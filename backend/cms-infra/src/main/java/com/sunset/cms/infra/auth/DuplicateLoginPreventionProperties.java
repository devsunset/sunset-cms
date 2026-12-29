package com.sunset.cms.infra.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;
import lombok.Getter;
import lombok.Setter;

/**
 * 중복 로그인 방지(동일 계정 동시 세션 제한) 기능을 프로필별로 제어합니다.
 * <p>바인딩: {@code cms.auth.duplicate-login-prevention.enabled}</p>
 */
@ConfigurationProperties(prefix = "cms.auth.duplicate-login-prevention")
@Getter
@Setter
public class DuplicateLoginPreventionProperties {

    /** {@code true}이면 동일 계정의 활성 세션이 있을 때 409(SESSION_ALREADY_ACTIVE)를 반환합니다. */
    private boolean enabled = true;

    

    
}

