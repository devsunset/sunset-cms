package com.sunset.cms.author.notification.service;

import com.sunset.cms.author.system.mail.dto.OutboundEmailMessage;
import com.sunset.cms.author.system.mail.port.OutboundEmailPort;
import com.sunset.cms.author.notification.dto.entity.NotificationEntity;
import com.sunset.cms.author.system.templates.dto.entity.NotificationTemplateEntity;
import com.sunset.cms.author.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.notification.mapper.NotificationMapper;
import com.sunset.cms.author.system.user.dto.CmsUserEmailRow;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Author 전용 알림 공통 진입점.
 * <p>메인 업무 트랜잭션 안에서 인앱 알림을 저장하고, 커밋 이후 {@link OutboundEmailPort}로 메일을 발송한다.
 * 메일 제목·본문은 템플릿의 {@code email_title_tpl}/{@code email_body_tpl}를 렌더한 값이며, 비어 있으면 인앱과 동일한 렌더 결과를 쓴다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
/**
 * NotificationFacade 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class NotificationFacade {

    private static final String EMAIL_CHANNEL = "EMAIL";

    private final NotificationMapper notificationMapper;
    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final OutboundEmailPort outboundEmailPort;

    public long sendInApp(NotificationSendRequest req) {
        validate(req);

        NotificationTemplateEntity template = notificationMapper.findTemplateByCode(req.getTemplateCode());
        if (template == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알림 템플릿을 찾을 수 없습니다.");
        }

        String title = render(template.getTitleTpl(), req.getTemplateParams());
        String body = render(template.getBodyTpl(), req.getTemplateParams());
        if (title.isBlank() || body.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알림 메시지 렌더링 결과가 비어있습니다.");
        }

        String emailSubject = resolveEmailTitle(template, req.getTemplateParams(), title);
        String emailBodyText = resolveEmailBody(template, req.getTemplateParams(), body);

        NotificationEntity n = new NotificationEntity();
        n.setType(req.getType());
        n.setSenderUserId(req.getSenderUserId());
        n.setSenderUsername(req.getSenderUsername());
        n.setTemplateCode(req.getTemplateCode());
        n.setTitle(title);
        n.setBody(body);
        n.setRouteKey(CommonUtil.blankToNull(req.getRouteKey()));
        n.setRouteParams(Objects.requireNonNullElse(req.getRouteParams(), Map.of()));
        n.setCreatedBy(req.getCreatedBy());

        notificationMapper.insertNotification(n);
        long notificationId = requireId(n.getId());
        notificationMapper.insertRecipients(notificationId, req.getReceiverUserIds());

        registerAfterCommitEmailDelivery(
                notificationId, req.getType(), req.getReceiverUserIds(), emailSubject, emailBodyText);
        return notificationId;
    }

    private void registerAfterCommitEmailDelivery(
            long notificationId,
            String type,
            List<String> receiverUserIds,
            String emailSubject,
            String emailBodyText) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            runAfterCommitEmailDelivery(notificationId, type, receiverUserIds, emailSubject, emailBodyText);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                runAfterCommitEmailDelivery(notificationId, type, receiverUserIds, emailSubject, emailBodyText);
            }
        });
    }

    /**
     * 템플릿에 정의된 메일 제목·본문(렌더 완료)을 수신자 등록 이메일로 발송한다.
     * SMTP/API 미설정 시 {@link OutboundEmailPort} 구현체(로그 스텁)가 선택된다.
     */
    private void runAfterCommitEmailDelivery(
            long notificationId,
            String type,
            List<String> receiverUserIds,
            String emailSubject,
            String emailBodyText) {
        try {
            NotificationEntity n = notificationMapper.findNotificationById(notificationId);
            if (n == null) {
                log.warn("notification not found for email delivery: id={}", notificationId);
                notificationMapper.insertDeliveryLog(
                        notificationId, EMAIL_CHANNEL, "FAIL", "notification row missing");
                return;
            }
            List<String> recipients = normalizeRecipientUserIds(receiverUserIds);
            if (recipients.isEmpty()) {
                notificationMapper.insertDeliveryLog(
                        notificationId, EMAIL_CHANNEL, "SKIPPED", "no recipients");
                return;
            }

            Map<String, String> emailByUserId = buildEmailByUserId(recipients);
            DeliveryStats stats =
                    deliverEmailsToRecipients(notificationId, type, recipients, emailByUserId, emailSubject, emailBodyText);

            if (stats.allSkipped()) {
                notificationMapper.insertDeliveryLog(
                        notificationId,
                        EMAIL_CHANNEL,
                        "SKIPPED",
                        "no recipient email address");
                return;
            }
            if (stats.anyFail()) {
                notificationMapper.insertDeliveryLog(
                        notificationId,
                        EMAIL_CHANNEL,
                        "FAIL",
                        stats.firstError() != null ? stats.firstError() : "send failed");
                return;
            }
            notificationMapper.insertDeliveryLog(notificationId, EMAIL_CHANNEL, "SUCCESS", null);
        } catch (RuntimeException e) {
            log.warn("notification email delivery failed (ignored): id={}", notificationId, e);
            try {
                notificationMapper.insertDeliveryLog(
                        notificationId, EMAIL_CHANNEL, "FAIL", CommonUtil.safeMessage(e));
            } catch (RuntimeException logEx) {
                log.warn("notification delivery log insert failed", logEx);
            }
        }
    }

    private record DeliveryStats(boolean anySent, boolean anyFail, String firstError) {
        boolean allSkipped() {
            return !anySent && !anyFail;
        }
    }

    private static List<String> normalizeRecipientUserIds(List<String> receiverUserIds) {
        if (receiverUserIds == null || receiverUserIds.isEmpty()) {
            return List.of();
        }
        return receiverUserIds.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .distinct()
                .toList();
    }

    private Map<String, String> buildEmailByUserId(List<String> receiverUserIds) {
        List<CmsUserEmailRow> rows =
                Objects.requireNonNullElse(cmsUserAdminMapper.selectEmailsByUserIds(receiverUserIds), List.of());
        Map<String, String> emailByUserId = new HashMap<>();
        for (CmsUserEmailRow row : rows) {
            if (row != null) {
                String uid = CommonUtil.blankToNull(row.userId());
                if (uid != null) {
                    emailByUserId.put(uid, row.email());
                }
            }
        }
        return emailByUserId;
    }

    private DeliveryStats deliverEmailsToRecipients(
            long notificationId,
            String type,
            List<String> receiverUserIds,
            Map<String, String> emailByUserId,
            String emailSubject,
            String emailBodyText) {
        boolean anySent = false;
        boolean anyFail = false;
        String firstError = null;

        for (String uid : receiverUserIds) {
            Optional<String> emailOpt = resolveRecipientEmail(emailByUserId, uid);
            if (emailOpt.isEmpty()) {
                log.info(
                        "notification email skipped (no address): notificationId={} userId={} type={}",
                        notificationId,
                        uid,
                        type);
            } else {
                try {
                    OutboundEmailMessage msg =
                            new OutboundEmailMessage(emailOpt.get().trim(), emailSubject, emailBodyText);
                    outboundEmailPort.send(msg);
                    anySent = true;
                } catch (MailException e) {
                    anyFail = true;
                    if (firstError == null) {
                        firstError = CommonUtil.safeMessage(e);
                    }
                    log.warn(
                            "notification email send failed: notificationId={} userId={}",
                            notificationId,
                            uid,
                            e);
                }
            }
        }
        return new DeliveryStats(anySent, anyFail, firstError);
    }

    private static Optional<String> resolveRecipientEmail(Map<String, String> emailByUserId, String userId) {
        if (emailByUserId == null || userId == null || userId.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(CommonUtil.blankToNull(emailByUserId.get(userId)));
    }

    private static void validate(NotificationSendRequest req) {
        if (req == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        if (CommonUtil.blankToNull(req.getType()) == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "type이 필요합니다.");
        }
        if (CommonUtil.blankToNull(req.getTemplateCode()) == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "templateCode가 필요합니다.");
        }
        if (req.getReceiverUserIds() == null || req.getReceiverUserIds().isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "receiverUserIds가 필요합니다.");
        }
    }

    private static Long requireId(Long id) {
        if (id == null || id <= 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "알림 ID 생성에 실패했습니다.");
        }
        return id;
    }

    private static String resolveEmailTitle(
            NotificationTemplateEntity template, Map<String, String> params, String inboxRenderedTitle) {
        String tpl = CommonUtil.blankToNull(template.getEmailTitleTpl());
        if (tpl == null) {
            return inboxRenderedTitle;
        }
        String rendered = render(tpl, params);
        return rendered.isBlank() ? inboxRenderedTitle : rendered;
    }

    private static String resolveEmailBody(
            NotificationTemplateEntity template, Map<String, String> params, String inboxRenderedBody) {
        String tpl = CommonUtil.blankToNull(template.getEmailBodyTpl());
        if (tpl == null) {
            return inboxRenderedBody;
        }
        String rendered = render(tpl, params);
        return rendered.isBlank() ? inboxRenderedBody : rendered;
    }

    private static String render(String tpl, Map<String, String> params) {
        String t = tpl == null ? "" : tpl;
        Map<String, String> p = params == null ? Map.of() : params;
        String out = t;
        for (Map.Entry<String, String> e : p.entrySet()) {
            String key = e.getKey();
            if (key == null || key.isBlank()) {
                continue;
            }
            String val = Objects.requireNonNullElse(e.getValue(), "");
            out = out.replace("${" + key + "}", val);
        }
        return out.trim();
    }
}
