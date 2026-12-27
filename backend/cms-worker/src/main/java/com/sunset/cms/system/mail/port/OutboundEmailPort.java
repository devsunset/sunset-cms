package com.sunset.cms.system.mail.port;

import com.sunset.cms.system.mail.dto.OutboundEmailMessage;

/**
 * OutboundEmailPort 인터페이스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public interface OutboundEmailPort {

    /**
     * 메일 1통을 전송한다.
     *
     * @param message 수신 주소·제목·텍스트 본문
     * @throws org.springframework.mail.MailException SMTP 구현체가 전송에 실패한 경우
     */
    void send(OutboundEmailMessage message);
}
