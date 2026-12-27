package com.sunset.cms.infra.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * {@code cms.redis.enabled=false}일 때 콘텐츠 등 캐시를 사용하지 않는다({@link NoOpCacheManager}).
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "false")
/**
 * NoOpCacheManagerConfiguration 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class NoOpCacheManagerConfiguration {

    @Bean
    public CacheManager cacheManager() {
        return new NoOpCacheManager();
    }
}
