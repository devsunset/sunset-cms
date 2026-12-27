package com.sunset.cms.author.system.mail.adapter;

import com.sunset.cms.author.system.mail.dto.OutboundEmailMessage;
import com.sunset.cms.author.system.mail.port.OutboundEmailPort;
import lombok.extern.slf4j.Slf4j;

/**
 * LoggingOutboundEmailAdapter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@Slf4j
public class LoggingOutboundEmailAdapter implements OutboundEmailPort {

    @Override
    public void send(OutboundEmailMessage message) {
        if (message == null) {
            return;
        }
        log.info(
                "[mail stub] would send email to={} subject={} (body omitted)",
                message.to(),
                message.subject());
    }
}
