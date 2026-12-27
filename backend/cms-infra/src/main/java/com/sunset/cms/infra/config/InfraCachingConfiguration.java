package com.sunset.cms.infra.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

/**
 * {@link org.springframework.cache.annotation.Cacheable} 활성화. 실제 {@link org.springframework.cache.CacheManager} 빈은
 * Redis 사용 시 {@link RedisCacheConfig}, 미사용 시 {@link NoOpCacheManagerConfiguration}에서 등록한다.
 */
@Configuration
@EnableCaching
/**
 * InfraCachingConfiguration 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class InfraCachingConfiguration {}
