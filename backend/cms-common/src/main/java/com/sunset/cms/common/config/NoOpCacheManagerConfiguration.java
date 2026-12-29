package com.sunset.cms.common.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "false")
@Slf4j
public class NoOpCacheManagerConfiguration {

    /**
     * @return {@link NoOpCacheManager} 인스턴스
     */
    @Bean
    public CacheManager cacheManager() {
        return new NoOpCacheManager();
    }

    /**
     * 기동 시 한 번: NoOp 캐시 사용 안내(발행 캐시 무효화가 실제로 동작하지 않음).
     */
    @Bean
    public ApplicationRunner noOpCacheManagerNotice(CacheManager cacheManager) {
        return args -> {
            if (cacheManager instanceof NoOpCacheManager) {
                log.info("cms.redis.enabled=false: NoOpCacheManager in use — publish cache evict does not invalidate Redis.");
            }
        };
    }
}
