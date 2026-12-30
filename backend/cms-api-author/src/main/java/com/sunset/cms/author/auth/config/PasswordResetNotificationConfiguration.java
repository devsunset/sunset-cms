package com.sunset.cms.author.auth.config;

import com.sunset.cms.author.auth.adapter.PasswordResetEmailNotificationAdapter;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import com.sunset.cms.common.mail.port.OutboundEmailPort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 비밀번호 재설정 알림 포트 빈 등록 설정이다.
 *
 * 메일 발송 자체는 cms-common의 OutboundEmailPort를 쓰고,
 * author 전용 알림(인앱)과의 조합만 여기서 등록한다.
 */
@Configuration
public class PasswordResetNotificationConfiguration {

    @Bean
    public PasswordResetNotificationPort passwordResetNotificationPort(
            OutboundEmailPort outboundEmailPort,
            NotificationFacade notificationFacade,
            @Value("${cms.auth.password-reset.log-plain-temp-password:false}") boolean logPlainTempPassword) {
        return new PasswordResetEmailNotificationAdapter(outboundEmailPort, notificationFacade, logPlainTempPassword);
    }
}
