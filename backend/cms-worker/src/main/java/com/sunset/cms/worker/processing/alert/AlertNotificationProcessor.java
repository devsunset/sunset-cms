package com.sunset.cms.worker.processing.alert;

import com.sunset.cms.common.alert.ApprovalSlaPolicy;
import com.sunset.cms.common.mail.dto.request.OutboundEmailRequest;
import com.sunset.cms.common.mail.port.OutboundEmailPort;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.worker.processing.alert.dto.response.AlertRecipientEmailInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.AlertTemplateInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.ExpiringContentInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.PendingApprovalInternalResponse;
import com.sunset.cms.worker.processing.alert.mapper.AlertNotificationMapper;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeSet;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 만료 알림·승인 기한(SLA) 알림 발송.
 *
 * <ul>
 *   <li>만료 임박: 발행 콘텐츠가 설정한 리드 일수(기본 7일·1일 전) 구간에 들어오면
 *       작성자와 CONTENT:PUBLISH 권한 보유자에게 인박스 알림(+메일)을 보낸다.</li>
 *   <li>만료: 만료된 발행 콘텐츠(보관 전환 포함, 최근 lookback 이내)를 같은 수신자에게 알린다.</li>
 *   <li>승인 SLA: 결재 대기 건이 기한 임박 구간에 들어오면 1회, 기한을 넘기면 하루 1회
 *       현재 단계 미결정 결재자에게 알린다.</li>
 * </ul>
 *
 * <p>중복 발송은 {@code cms_alert_dispatch.alert_key} 선점(ON CONFLICT DO NOTHING)으로 막는다.
 * 만료일·기한이 바뀌면 키가 달라져 다시 알린다. 문구는 인박스 템플릿을 우선 쓰고,
 * 템플릿이 삭제됐으면 내장 기본 문구로 발송을 계속한다.</p>
 *
 * <p>설정: {@code cms.alert.enabled}(기본 true),
 * {@code cms.alert.expiry.lead-days}(기본 {@code 7,1}),
 * {@code cms.alert.expiry.expired-lookback-days}(기본 7),
 * {@code cms.alert.approval.sla-hours-normal}(기본 48),
 * {@code cms.alert.approval.sla-hours-urgent}(기본 8),
 * {@code cms.alert.approval.due-soon-hours}(기본 4).</p>
 */
@Service
@Slf4j
public class AlertNotificationProcessor {

    static final String TYPE_EXPIRING_SOON = "CONTENT_EXPIRING_SOON";
    static final String TYPE_EXPIRED = "CONTENT_EXPIRED";
    static final String TYPE_SLA_DUE_SOON = "APPROVAL_SLA_DUE_SOON";
    static final String TYPE_SLA_OVERDUE = "APPROVAL_SLA_OVERDUE";

    private static final String ROUTE_CONTENT_STUDIO = "CONTENT_STUDIO";
    private static final String ROUTE_DEPLOY_DETAIL = "DEPLOY_REQUEST_DETAIL";
    private static final DateTimeFormatter DISPLAY_FORMAT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Asia/Seoul"));
    private static final int MAX_TITLE_LENGTH = 255;

    @Value("${cms.alert.enabled:true}")
    private boolean enabled;

    @Value("${cms.alert.expiry.lead-days:7,1}")
    private String leadDaysConfig;

    @Value("${cms.alert.expiry.expired-lookback-days:7}")
    private int expiredLookbackDays;

    @Value("${cms.alert.approval.sla-hours-normal:48}")
    private int slaHoursNormal;

    @Value("${cms.alert.approval.sla-hours-urgent:8}")
    private int slaHoursUrgent;

    @Value("${cms.alert.approval.due-soon-hours:4}")
    private int dueSoonHours;

    @Value("${cms.alert.batch-size:200}")
    private int batchSize;

    private final AlertNotificationMapper mapper;
    private final OutboundEmailPort outboundEmailPort;
    private final AlertNotificationProcessor self;

    public AlertNotificationProcessor(
            AlertNotificationMapper mapper,
            OutboundEmailPort outboundEmailPort,
            @Lazy AlertNotificationProcessor self) {
        this.mapper = mapper;
        this.outboundEmailPort = outboundEmailPort;
        this.self = self;
    }

    /** 한 주기 실행. 반환값은 이번 주기에 새로 발송한 알림 수. */
    public int runCycle() {
        return runCycle(OffsetDateTime.now());
    }

    int runCycle(OffsetDateTime now) {
        if (!enabled) {
            return 0;
        }
        int sent = 0;
        sent += runExpirySoon(now);
        sent += runExpired(now);
        sent += runApprovalSla(now);
        if (sent > 0) {
            log.info("[ALERT] notifications sent: count={}", sent);
        }
        return sent;
    }

    private int runExpirySoon(OffsetDateTime now) {
        List<Integer> leadDays = parseLeadDays(leadDaysConfig);
        if (leadDays.isEmpty()) {
            return 0;
        }
        int maxLead = leadDays.get(leadDays.size() - 1);
        List<ExpiringContentInternalResponse> rows =
                nullSafe(mapper.selectExpiringContents(maxLead, batchLimit()));
        int sent = 0;
        for (ExpiringContentInternalResponse row : rows) {
            if (row == null || row.expiresAt() == null) {
                continue;
            }
            Integer bucket = leadBucket(leadDays, now, row.expiresAt());
            if (bucket == null) {
                continue;
            }
            String key = "CONTENT_EXPIRY:" + row.contentId() + ":"
                    + row.expiresAt().toEpochSecond() + ":" + bucket;
            Map<String, String> params = new LinkedHashMap<>();
            params.put("title", safeTitle(row.title()));
            params.put("expiresAt", DISPLAY_FORMAT.format(row.expiresAt()));
            params.put("remainingLabel", remainingLabel(now, row.expiresAt()));
            params.put("linkLabel", "콘텐츠 편집 화면");
            sent += dispatchSafely(new AlertCommand(
                    key, TYPE_EXPIRING_SOON, params, ROUTE_CONTENT_STUDIO,
                    Map.of("id", row.contentId()),
                    () -> nullSafe(mapper.selectExpiryRecipientIds(row.authorId()))));
        }
        return sent;
    }

    private int runExpired(OffsetDateTime now) {
        int lookback = expiredLookbackDays > 0 ? expiredLookbackDays : 7;
        List<ExpiringContentInternalResponse> rows =
                nullSafe(mapper.selectExpiredContents(lookback, batchLimit()));
        int sent = 0;
        for (ExpiringContentInternalResponse row : rows) {
            if (row == null || row.expiresAt() == null) {
                continue;
            }
            String key = "CONTENT_EXPIRED:" + row.contentId() + ":" + row.expiresAt().toEpochSecond();
            Map<String, String> params = new LinkedHashMap<>();
            params.put("title", safeTitle(row.title()));
            params.put("expiresAt", DISPLAY_FORMAT.format(row.expiresAt()));
            params.put("linkLabel", "콘텐츠 편집 화면");
            sent += dispatchSafely(new AlertCommand(
                    key, TYPE_EXPIRED, params, ROUTE_CONTENT_STUDIO,
                    Map.of("id", row.contentId()),
                    () -> nullSafe(mapper.selectExpiryRecipientIds(row.authorId()))));
        }
        return sent;
    }

    private int runApprovalSla(OffsetDateTime now) {
        List<PendingApprovalInternalResponse> rows =
                nullSafe(mapper.selectPendingApprovals(batchLimit()));
        int sent = 0;
        for (PendingApprovalInternalResponse row : rows) {
            if (row == null || row.stageStartedAt() == null) {
                continue;
            }
            String status = ApprovalSlaPolicy.status(
                    now, row.stageStartedAt(), row.priority(),
                    slaHoursNormal, slaHoursUrgent, dueSoonHours);
            if (ApprovalSlaPolicy.STATUS_OK.equals(status)
                    || ApprovalSlaPolicy.STATUS_NONE.equals(status)) {
                continue;
            }
            OffsetDateTime dueAt = ApprovalSlaPolicy.dueAt(
                    row.stageStartedAt(), row.priority(), slaHoursNormal, slaHoursUrgent);
            boolean overdue = ApprovalSlaPolicy.STATUS_OVERDUE.equals(status);
            String type = overdue ? TYPE_SLA_OVERDUE : TYPE_SLA_DUE_SOON;
            // 기한 초과는 하루 단위 버킷으로 재알림하고, 임박은 단계당 1회만 보낸다.
            long overdueDayBucket = overdue
                    ? Math.max(0, Duration.between(dueAt, now).toDays())
                    : 0;
            String key = (overdue ? "APPROVAL_SLA_OVERDUE:" : "APPROVAL_SLA_DUE_SOON:")
                    + row.requestId() + ":" + row.currentStageNo() + ":" + dueAt.toEpochSecond()
                    + (overdue ? ":" + overdueDayBucket : "");
            Map<String, String> params = new LinkedHashMap<>();
            params.put("title", approvalTitle(row));
            params.put("contentTitles", contentTitlesLabel(row));
            params.put("stageNo", String.valueOf(row.currentStageNo()));
            params.put("requester", Objects.requireNonNullElse(row.requestedByUsername(), row.requestedBy()));
            params.put("dueAt", DISPLAY_FORMAT.format(dueAt));
            params.put("remainingLabel", remainingLabel(now, dueAt));
            params.put("overdueLabel", overdueLabel(dueAt, now));
            params.put("linkLabel", "발행 결재 화면");
            sent += dispatchSafely(new AlertCommand(
                    key, type, params, ROUTE_DEPLOY_DETAIL,
                    Map.of("id", row.requestId()),
                    () -> nullSafe(mapper.selectPendingApproverIds(row.requestId(), row.currentStageNo()))));
        }
        return sent;
    }

    private int dispatchSafely(AlertCommand command) {
        try {
            SentAlert sent = self.dispatchOne(command);
            if (sent == null) {
                return 0;
            }
            deliverEmail(sent);
            return 1;
        } catch (RuntimeException e) {
            log.warn("[ALERT] dispatch failed (key={}): {}", command.alertKey(), e.getMessage());
            return 0;
        }
    }

    /**
     * 알림 1건 발송(트랜잭션). 수신자가 없으면 선점하지 않고 건너뛴다(수신자가 생기면 다음 주기에 발송).
     * 이미 발송된 키면 null.
     */
    @Transactional
    public SentAlert dispatchOne(AlertCommand command) {
        List<String> recipients = normalizeRecipients(command.recipients().get());
        if (recipients.isEmpty()) {
            log.info("[ALERT] no recipients, skipped (key={})", command.alertKey());
            return null;
        }
        if (mapper.claimDispatch(command.alertKey(), command.type()) == 0) {
            return null;
        }
        RenderedMessage message = render(command.type(), command.params());
        Long notificationId = mapper.insertNotification(
                command.type(), command.type(), message.title(), message.body(),
                command.routeKey(), command.routeParams());
        if (notificationId == null || notificationId <= 0) {
            throw new IllegalStateException("알림 ID 생성에 실패했습니다: " + command.alertKey());
        }
        mapper.insertRecipients(notificationId, recipients);
        mapper.linkDispatchNotification(command.alertKey(), notificationId);
        return new SentAlert(notificationId, recipients, message.emailSubject(), message.emailBody());
    }

    /** 커밋 후 메일 발송. 실패해도 인박스 알림은 유지되고 발송 로그에 남는다. */
    private void deliverEmail(SentAlert sent) {
        try {
            List<AlertRecipientEmailInternalResponse> rows =
                    nullSafe(mapper.selectEmailsByUserIds(sent.recipients()));
            Map<String, String> emailByUserId = new LinkedHashMap<>();
            for (AlertRecipientEmailInternalResponse row : rows) {
                if (row != null && CommonUtil.blankToNull(row.email()) != null) {
                    emailByUserId.put(row.userId(), row.email().trim());
                }
            }
            boolean anySent = false;
            boolean anyFail = false;
            String firstError = null;
            for (String userId : sent.recipients()) {
                String email = emailByUserId.get(userId);
                if (email == null) {
                    continue;
                }
                try {
                    outboundEmailPort.send(new OutboundEmailRequest(email, sent.subject(), sent.body()));
                    anySent = true;
                } catch (MailException e) {
                    anyFail = true;
                    if (firstError == null) {
                        firstError = CommonUtil.safeMessage(e);
                    }
                    log.warn("[ALERT] email failed (notificationId={} userId={})",
                            sent.notificationId(), userId, e);
                }
            }
            String status = anyFail ? "FAIL" : (anySent ? "SUCCESS" : "SKIPPED");
            String error = anyFail ? firstError : (anySent ? null : "no recipient email address");
            mapper.insertDeliveryLog(sent.notificationId(), "EMAIL", status, error);
        } catch (RuntimeException e) {
            log.warn("[ALERT] email delivery failed (notificationId={})", sent.notificationId(), e);
        }
    }

    private RenderedMessage render(String type, Map<String, String> params) {
        AlertTemplateInternalResponse template = mapper.selectTemplateByCode(type);
        String titleTpl;
        String bodyTpl;
        String emailTitleTpl;
        String emailBodyTpl;
        if (template == null) {
            log.warn("[ALERT] template missing, using built-in message (type={})", type);
            String[] fallback = fallbackTemplates(type);
            titleTpl = fallback[0];
            bodyTpl = fallback[1];
            emailTitleTpl = null;
            emailBodyTpl = null;
        } else {
            titleTpl = template.titleTpl();
            bodyTpl = template.bodyTpl();
            emailTitleTpl = template.emailTitleTpl();
            emailBodyTpl = template.emailBodyTpl();
        }
        String title = truncate(renderTemplate(titleTpl, params), MAX_TITLE_LENGTH);
        String body = renderTemplate(bodyTpl, params);
        String subject = CommonUtil.blankToNull(emailTitleTpl) == null
                ? title : truncate(renderTemplate(emailTitleTpl, params), MAX_TITLE_LENGTH);
        String emailBody = CommonUtil.blankToNull(emailBodyTpl) == null
                ? body : renderTemplate(emailBodyTpl, params);
        return new RenderedMessage(title, body, subject, emailBody);
    }

    static String[] fallbackTemplates(String type) {
        return switch (type) {
            case TYPE_EXPIRING_SOON -> new String[] {
                "콘텐츠 만료 임박 — ${title}",
                "발행 콘텐츠가 곧 만료됩니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}\n• 남은 기간: ${remainingLabel}"};
            case TYPE_EXPIRED -> new String[] {
                "콘텐츠가 만료되었습니다 — ${title}",
                "발행 콘텐츠가 만료되어 공개 화면에서 제외됩니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}"};
            case TYPE_SLA_DUE_SOON -> new String[] {
                "결재 기한 임박 — ${title}",
                "결재 기한이 임박했습니다.\n\n• 신청 건: ${title}\n• 결재 기한: ${dueAt} (${remainingLabel})"};
            default -> new String[] {
                "결재 기한 초과 — ${title}",
                "결재 기한을 초과했습니다.\n\n• 신청 건: ${title}\n• 결재 기한: ${dueAt} (${overdueLabel})"};
        };
    }

    static String renderTemplate(String tpl, Map<String, String> params) {
        String out = tpl == null ? "" : tpl;
        for (Map.Entry<String, String> e : params.entrySet()) {
            out = out.replace("${" + e.getKey() + "}", Objects.requireNonNullElse(e.getValue(), ""));
        }
        return out.trim();
    }

    /** 리드 일수 설정 파싱(오름차순·중복 제거·양수만). 비정상이면 기본 7,1. */
    static List<Integer> parseLeadDays(String config) {
        TreeSet<Integer> days = new TreeSet<>();
        if (config != null) {
            for (String part : config.split(",")) {
                try {
                    int day = Integer.parseInt(part.trim());
                    if (day > 0) {
                        days.add(day);
                    }
                } catch (NumberFormatException ignored) {
                    // 잘못된 항목은 건너뛴다.
                }
            }
        }
        return days.isEmpty() ? List.of(1, 7) : List.copyOf(days);
    }

    /**
     * 남은 기간이 들어간 가장 작은 리드 구간. 예: 리드 [1,7], 남은 3일 → 7 구간(1회 발송),
     * 남은 12시간 → 1 구간. 아직 어느 구간에도 안 들어왔으면 null.
     */
    static Integer leadBucket(List<Integer> leadDaysAscending, OffsetDateTime now, OffsetDateTime expiresAt) {
        Duration remaining = Duration.between(now, expiresAt);
        if (remaining.isNegative() || remaining.isZero()) {
            return null;
        }
        for (int lead : leadDaysAscending) {
            if (remaining.compareTo(Duration.ofDays(lead)) <= 0) {
                return lead;
            }
        }
        return null;
    }

    static String remainingLabel(OffsetDateTime now, OffsetDateTime target) {
        Duration remaining = Duration.between(now, target);
        if (remaining.isNegative() || remaining.isZero()) {
            return "기한 도래";
        }
        long days = remaining.toDays();
        long hours = remaining.toHoursPart();
        if (days >= 1) {
            return hours > 0 ? days + "일 " + hours + "시간 남음" : days + "일 남음";
        }
        long minutes = remaining.toMinutesPart();
        if (hours >= 1) {
            return minutes > 0 ? hours + "시간 " + minutes + "분 남음" : hours + "시간 남음";
        }
        return Math.max(1, remaining.toMinutes()) + "분 남음";
    }

    static String overdueLabel(OffsetDateTime dueAt, OffsetDateTime now) {
        Duration overdue = Duration.between(dueAt, now);
        if (overdue.isNegative() || overdue.isZero()) {
            return "기한 도래";
        }
        long days = overdue.toDays();
        long hours = overdue.toHoursPart();
        if (days >= 1) {
            return hours > 0 ? days + "일 " + hours + "시간 초과" : days + "일 초과";
        }
        long minutes = overdue.toMinutesPart();
        if (hours >= 1) {
            return minutes > 0 ? hours + "시간 " + minutes + "분 초과" : hours + "시간 초과";
        }
        return Math.max(1, overdue.toMinutes()) + "분 초과";
    }

    private static String approvalTitle(PendingApprovalInternalResponse row) {
        String first = CommonUtil.blankToNull(row.firstContentTitle());
        if (first == null) {
            return "발행 신청 #" + row.requestId();
        }
        return row.itemCount() > 1 ? first + " 외 " + (row.itemCount() - 1) + "건" : first;
    }

    private static String contentTitlesLabel(PendingApprovalInternalResponse row) {
        String first = CommonUtil.blankToNull(row.firstContentTitle());
        if (first == null) {
            return "(대상 콘텐츠 없음)";
        }
        return row.itemCount() > 1 ? first + " 외 " + (row.itemCount() - 1) + "건" : first;
    }

    private static String safeTitle(String title) {
        String t = CommonUtil.blankToNull(title);
        return t == null ? "(제목 없음)" : t;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static List<String> normalizeRecipients(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        List<String> out = new ArrayList<>();
        for (String uid : raw) {
            String trimmed = CommonUtil.blankToNull(uid);
            if (trimmed != null && !out.contains(trimmed)) {
                out.add(trimmed);
            }
        }
        return out;
    }

    private int batchLimit() {
        return batchSize > 0 ? Math.min(batchSize, 1000) : 200;
    }

    private static <T> List<T> nullSafe(List<T> rows) {
        return rows == null ? List.of() : rows;
    }

    @FunctionalInterface
    interface RecipientSupplier {
        List<String> get();
    }

    record AlertCommand(
            String alertKey,
            String type,
            Map<String, String> params,
            String routeKey,
            Map<String, Object> routeParams,
            RecipientSupplier recipients) {
    }

    record SentAlert(long notificationId, List<String> recipients, String subject, String body) {
    }

    private record RenderedMessage(String title, String body, String emailSubject, String emailBody) {
    }
}
