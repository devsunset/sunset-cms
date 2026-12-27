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
/**
 * DuplicateLoginPreventionProperties 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class DuplicateLoginPreventionProperties {

    /** {@code true}이면 동일 계정의 활성 세션이 있을 때 409(SESSION_ALREADY_ACTIVE)를 반환합니다. */
    private boolean enabled = true;

    

    
}

