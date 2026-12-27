package com.sunset.cms.infra.security;

import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * PepperedPasswordEncoder 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class PepperedPasswordEncoder implements PasswordEncoder {

    private final String pepper;
    private final PasswordEncoder delegate;

    public PepperedPasswordEncoder(String pepper, PasswordEncoder delegate) {
        this.pepper = pepper != null ? pepper : "";
        this.delegate = delegate;
    }

    @Override
    public String encode(CharSequence rawPassword) {
        return delegate.encode(pepper + rawPassword);
    }

    @Override
    public boolean matches(CharSequence rawPassword, String encodedPassword) {
        return delegate.matches(pepper + rawPassword, encodedPassword);
    }
}
