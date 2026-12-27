package com.sunset.cms.system.mail.config;

import com.sunset.cms.system.common.util.CommonUtil;
import com.sunset.cms.system.mail.adapter.LoggingOutboundEmailAdapter;
import com.sunset.cms.system.mail.adapter.SmtpOutboundEmailAdapter;
import com.sunset.cms.system.mail.port.OutboundEmailPort;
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
     * {@link CmsMailProperties#isEnabled()} 이 참이고 {@link JavaMailSender} 와 발신 주소가 모두 있으면
     * {@link SmtpOutboundEmailAdapter}, 그렇지 않으면 {@link LoggingOutboundEmailAdapter} 를 반환한다.
     *
     * @param mailProperties {@code cms.mail.*} 설정
     * @param javaMailSenderProvider SMTP 빈 (미구성 시 empty)
     * @param springMailUsername {@code spring.mail.username} (발신 주소 후보)
     * @return 실제 SMTP 또는 로그 스텁 구현체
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

    /**
     * {@link CmsMailProperties#getFrom()} 이 비어 있으면 {@code spring.mail.username} 을 From 으로 쓴다.
     *
     * @param mailProperties 발신자 설정
     * @param springMailUsername SMTP 사용자명(이메일 형태인 경우가 많음)
     * @return 트림 후 유효한 발신 주소, 없으면 {@code null}
     */
    private static String resolveFromAddress(CmsMailProperties mailProperties, String springMailUsername) {
        String a = CommonUtil.blankToNull(mailProperties.getFrom());
        if (a != null) {
            return a;
        }
        return CommonUtil.blankToNull(springMailUsername);
    }
}
