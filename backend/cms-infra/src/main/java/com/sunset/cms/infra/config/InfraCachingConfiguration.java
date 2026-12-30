package com.sunset.cms.infra.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

/**
 * {@link org.springframework.cache.annotation.Cacheable} 활성화. 실제 {@link org.springframework.cache.CacheManager} 빈은
 * Redis 사용 시 {@link RedisCacheConfiguration}, 미사용 시 {@link NoOpCacheManagerConfiguration}에서 등록한다.
 */
@Configuration
@EnableCaching
public class InfraCachingConfiguration {}
