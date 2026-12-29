package com.sunset.cms.author.auth.adapter;

import com.sunset.cms.author.system.mail.dto.OutboundEmailMessage;
import com.sunset.cms.author.system.mail.port.OutboundEmailPort;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.author.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.notification.service.NotificationFacade;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.util.CommonUtil;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;

/**
 * PasswordResetEmailNotificationAdapter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@Slf4j
public class PasswordResetEmailNotificationAdapter implements PasswordResetNotificationPort {

    private static final String TEMPLATE_PASSWORD_RESET_OPERATOR = "PASSWORD_RESET_OPERATOR_HANDOFF";
    private static final String ROUTE_KEY_USER_ADMIN_DETAIL = "USER_ADMIN_DETAIL";

    private final OutboundEmailPort outboundEmailPort;
    private final NotificationFacade notificationFacade;
    private final boolean logPlainTempPassword;

    public PasswordResetEmailNotificationAdapter(
            OutboundEmailPort outboundEmailPort,
            NotificationFacade notificationFacade,
            boolean logPlainTempPassword) {
        this.outboundEmailPort = outboundEmailPort;
        this.notificationFacade = notificationFacade;
        this.logPlainTempPassword = logPlainTempPassword;
    }

    @Override
    public void notifyTemporaryPasswordIssued(
            String actorUserId,
            String actorDisplayName,
            String targetLoginId,
            String targetDisplayName,
            String email,
            String plainTemporaryPassword) {
        log.info(
                "[auth] temp password channel: loginId={} email={}",
                targetLoginId,
                email != null && !email.isBlank() ? email : "(none)");
        if (logPlainTempPassword) {
            log.warn(
                    "[password-reset] TEMP (dev only): loginId={} plainTemp={}",
                    targetLoginId,
                    plainTemporaryPassword);
        }
        sendOperatorHandoffInboxIfNeeded(
                actorUserId,
                actorDisplayName,
                targetLoginId,
                targetDisplayName,
                email,
                plainTemporaryPassword);

        String emailNorm = CommonUtil.blankToNull(email);
        if (emailNorm == null) {
            log.info(
                    "[auth] skip email body — no address for loginId={}",
                    targetLoginId);
            return;
        }
        if (plainTemporaryPassword == null || plainTemporaryPassword.isBlank()) {
            log.warn("[auth] skip email — empty temp password for loginId={}", targetLoginId);
            return;
        }
        String safeLogin = targetLoginId != null ? targetLoginId : "";
        OutboundEmailMessage msg =
                new OutboundEmailMessage(
                        emailNorm.trim(),
                        "[SUNSET CMS] \uC784\uC2DC \uBE44\uBC00\uBC88\uD638 \uC548\uB0B4",
                        buildBody(safeLogin, plainTemporaryPassword));
        try {
            outboundEmailPort.send(msg);
        } catch (MailException e) {
            log.error(
                    "[auth] mail send failed (user remains created): loginId={}",
                    targetLoginId,
                    e);
        }
    }

    private void sendOperatorHandoffInboxIfNeeded(
            String actorUserId,
            String actorDisplayName,
            String targetLoginId,
            String targetDisplayName,
            String email,
            String plainTemporaryPassword) {
        if (!logPlainTempPassword) {
            return;
        }
        if (actorUserId == null || actorUserId.isBlank()) {
            return;
        }
        if (plainTemporaryPassword == null || plainTemporaryPassword.isBlank()) {
            return;
        }
        Map<String, String> params = new LinkedHashMap<>();
        params.put(
                "operatorLoginId",
                Objects.requireNonNullElse(actorDisplayName, actorUserId));
        params.put("targetUserId", targetLoginId != null ? targetLoginId : "");
        params.put("targetLoginId", targetLoginId != null ? targetLoginId : "");
        params.put("targetDisplayName", targetDisplayName != null ? targetDisplayName : "");
        params.put("targetEmail", email != null && !email.isBlank() ? email : "(\uC5C6\uC74C)");
        params.put("plainTempPassword", plainTemporaryPassword);

        NotificationSendRequest req = new NotificationSendRequest();
        req.setType(TEMPLATE_PASSWORD_RESET_OPERATOR);
        req.setTemplateCode(TEMPLATE_PASSWORD_RESET_OPERATOR);
        req.setTemplateParams(params);
        req.setRouteKey(ROUTE_KEY_USER_ADMIN_DETAIL);
        req.setRouteParams(Map.of("userId", targetLoginId != null ? targetLoginId : ""));
        req.setReceiverUserIds(List.of(actorUserId));
        req.setSenderUserId(actorUserId);
        req.setSenderUsername(actorDisplayName);
        req.setCreatedBy(actorUserId);
        try {
            notificationFacade.sendInApp(req);
        } catch (BusinessException e) {
            log.warn("[auth] operator inbox skipped: {}", CommonUtil.safeMessage(e));
        } catch (RuntimeException e) {
            log.warn("[auth] operator inbox failed (ignored)", e);
        }
    }

    private static String buildBody(String loginId, String plainPassword) {
        return "\uC548\uB155\uD558\uC138\uC694.\n\n"
                + "SUNSET CMS \uAD00\uB9AC\uC790\uAC00 \uC784\uC2DC \uBE44\uBC00\uBC88\uD638\uB97C \uBC1C\uAE09\uD588\uC2B5\uB2C8\uB2E4.\n\n"
                + "\uB85C\uADF8\uC778 ID: "
                + loginId
                + "\n"
                + "\uC784\uC2DC \uBE44\uBC00\uBC88\uD638: "
                + plainPassword
                + "\n\n"
                + "\uBCF4\uC548\uC744 \uC704\uD574 \uCD5C\uCD08 \uB85C\uADF8\uC778 \uD6C4 \uBE44\uBC00\uBC88\uD638\uB97C \uBCC0\uACBD\uD574 \uC8FC\uC138\uC694.\n";
    }
}
