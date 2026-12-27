package com.sunset.cms.infra.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Redis 사용 여부. {@code false}이면 Redis 자동설정·캐시를 끄고(콘텐츠 캐시 비활성), Author는 Spring Session JDBC를 사용한다.
 */
@ConfigurationProperties(prefix = "cms.redis")
@Getter
@Setter
/**
 * CmsRedisProperties 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class CmsRedisProperties {

    /** {@code false}일 때 Redis 연동 및 Redis 기반 캐시를 사용하지 않는다. 기본 {@code true}는 기존 동작. */
    private boolean enabled = true;
}
