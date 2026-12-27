package com.sunset.cms.system.mail.adapter;

import com.sunset.cms.system.common.util.CommonUtil;
import com.sunset.cms.system.mail.dto.OutboundEmailMessage;
import com.sunset.cms.system.mail.port.OutboundEmailPort;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;

/**
 * SmtpOutboundEmailAdapter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public class SmtpOutboundEmailAdapter implements OutboundEmailPort {

    private final JavaMailSender mailSender;
    private final String fromAddress;

    /**
     * @param mailSender 애플리케이션에 구성된 SMTP 클라이언트
     * @param fromAddress MIME From 헤더에 쓸 발신 주소
     */
    public SmtpOutboundEmailAdapter(JavaMailSender mailSender, String fromAddress) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
    }

    /**
     * 수신 주소가 비어 있으면 아무 것도 하지 않는다. MIME 생성 실패 시 {@link MailPreparationException} 을 던진다.
     *
     * @param message 수신·제목·본문
     */
    @Override
    public void send(OutboundEmailMessage message) {
        if (message == null) {
            return;
        }
        String to = CommonUtil.blankToNull(message.to());
        if (to == null) {
            return;
        }
        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper =
                    new MimeMessageHelper(mime, false, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress);
            helper.setTo(to);
            helper.setSubject(message.subject() != null ? message.subject() : "");
            helper.setText(message.textBody() != null ? message.textBody() : "", false);
            mailSender.send(mime);
        } catch (MessagingException e) {
            throw new MailPreparationException("메일 메시지 생성에 실패했습니다.", e);
        }
    }
}
