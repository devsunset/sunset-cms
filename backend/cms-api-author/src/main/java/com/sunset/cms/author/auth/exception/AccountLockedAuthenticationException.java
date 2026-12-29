package com.sunset.cms.author.auth.exception;

import org.springframework.security.core.AuthenticationException;

/**
 * AccountLockedAuthenticationException 클래스.
 *
 * 오류 코드와 예외 전파 규약을 정의하는 예외 처리 구성 요소이다.
 * 클라이언트 응답 형식과 서버 내부 원인(cause) 보존 정책을 함께 관리한다.
 */
public class AccountLockedAuthenticationException extends AuthenticationException {

    private static final long serialVersionUID = 1L;

    public AccountLockedAuthenticationException(String msg, Throwable cause) {
        super(msg, cause);
    }
}
