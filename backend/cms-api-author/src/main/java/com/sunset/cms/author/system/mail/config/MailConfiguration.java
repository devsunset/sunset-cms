package com.sunset.cms.author.system.mail.config;

import com.sunset.cms.author.auth.adapter.PasswordResetEmailNotificationAdapter;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.author.notification.service.NotificationFacade;
import com.sunset.cms.author.system.mail.adapter.LoggingOutboundEmailAdapter;
import com.sunset.cms.author.system.mail.adapter.SmtpOutboundEmailAdapter;
import com.sunset.cms.author.system.mail.port.OutboundEmailPort;
import com.sunset.cms.common.util.CommonUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;

/**
 * MailConfiguration 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
@Configuration
@EnableConfigurationProperties(CmsMailProperties.class)
@Slf4j
public class MailConfiguration {

    /**
     * 유일한 {@link OutboundEmailPort} 빈. HTTP API 전환 시 이 메서드만 수정하거나 이 빈을 대체 등록하면 된다.
     */
    @Bean
    public OutboundEmailPort outboundEmailPort(
            CmsMailProperties mailProperties,
            ObjectProvider<JavaMailSender> javaMailSenderProvider,
            @Value("${spring.mail.username:}") String springMailUsername) {
        JavaMailSender sender = javaMailSenderProvider.getIfAvailable();
        String from = resolveFromAddress(mailProperties, springMailUsername);
        if (mailProperties.isEnabled() && sender != null && from != null) {
            log.info("Outbound email: SMTP enabled (from={})", from);
            return new SmtpOutboundEmailAdapter(sender, from);
        }
        if (mailProperties.isEnabled() && sender == null) {
            log.warn(
                    "cms.mail.enabled=true 이지만 JavaMailSender 가 없습니다. spring.mail.host 등을 설정하세요. "
                            + "현재는 로그 스텁만 사용합니다.");
        } else if (mailProperties.isEnabled() && from == null) {
            log.warn(
                    "cms.mail.enabled=true 이지만 발신 주소가 없습니다. cms.mail.from 또는 spring.mail.username 을 설정하세요. "
                            + "현재는 로그 스텁만 사용합니다.");
        }
        return new LoggingOutboundEmailAdapter();
    }

    private static String resolveFromAddress(CmsMailProperties mailProperties, String springMailUsername) {
        String a = CommonUtil.blankToNull(mailProperties.getFrom());
        if (a != null) {
            return a;
        }
        return CommonUtil.blankToNull(springMailUsername);
    }

    @Bean
    public PasswordResetNotificationPort passwordResetNotificationPort(
            OutboundEmailPort outboundEmailPort,
            NotificationFacade notificationFacade,
            @Value("${cms.auth.password-reset.log-plain-temp-password:false}") boolean logPlainTempPassword) {
        return new PasswordResetEmailNotificationAdapter(outboundEmailPort, notificationFacade, logPlainTempPassword);
    }
}
