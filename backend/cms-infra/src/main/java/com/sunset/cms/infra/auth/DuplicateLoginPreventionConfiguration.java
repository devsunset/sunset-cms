package com.sunset.cms.infra.auth;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * {@link DuplicateLoginPreventionProperties}를 스프링 빈으로 등록합니다.
 */
@Configuration
@EnableConfigurationProperties(DuplicateLoginPreventionProperties.class)
/**
 * DuplicateLoginPreventionConfiguration 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class DuplicateLoginPreventionConfiguration {
}

