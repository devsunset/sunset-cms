package com.sunset.cms.system.config;

import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.sunset.cms.worker.processing.contentdeploy.dto.response.ContentResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;

/**
 * RedisCacheConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "true", matchIfMissing = true)
@Slf4j
public class RedisCacheConfig {

    /** 콘텐츠 단건/목록 캐시 이름 (키 프리픽스로 Redis에 저장된다). */
    public static final String CACHE_CONTENT = "content:v4";

    @Value("${cache.content-ttl-minutes:10}")
    private long contentTtlMinutes;

    /**
     * Redis 연결을 사용하는 {@link RedisCacheManager} 를 등록한다.
     *
     * <p>값 직렬화에는 {@link GenericJackson2JsonRedisSerializer} 와 커스텀 {@link ObjectMapper} 를 쓰며,
     * {@link ContentResponse} 및 맵 타입 하위만 다형성 허용으로 제한한다.</p>
     *
     * @param connectionFactory Redis 연결
     * @return 기본 TTL 이 {@code cache.content-ttl-minutes} 인 캐시 매니저
     */
    @Bean
    public CacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        ObjectMapper om = new ObjectMapper();
        om.registerModule(new JavaTimeModule());
        om.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        BasicPolymorphicTypeValidator validator = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType(java.util.Map.class)
                .allowIfSubType(java.util.HashMap.class)
                .allowIfSubType(ContentResponse.class)
                .build();
        om.activateDefaultTyping(validator, ObjectMapper.DefaultTyping.NON_FINAL, JsonTypeInfo.As.PROPERTY);
        GenericJackson2JsonRedisSerializer serializer = new GenericJackson2JsonRedisSerializer(om);

        RedisCacheConfiguration config = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(contentTtlMinutes))
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(serializer));

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(config)
                .build();
    }

    /**
     * 캐시 계층 오류 시 예외를 삼키지 않고 로깅한다. GET 실패 시 해당 키를 제거해
     * 이후 요청이 오래된/손상된 엔트리에 묶이지 않도록 한다.
     *
     * @return Spring Cache 추상화용 오류 핸들러
     */
    @Bean
    public CacheErrorHandler cacheErrorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Cache GET error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
                tryEvict(cache, key);
            }

            @Override
            public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
                log.warn("Cache PUT error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
            }

            @Override
            public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Cache EVICT error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
            }

            @Override
            public void handleCacheClearError(RuntimeException exception, Cache cache) {
                log.warn("Cache CLEAR error (cache={}): {}", cacheName(cache), exception.getMessage());
            }

            /** GET 오류 후 캐시 일관성을 위해 키 단위 제거를 시도한다. */
            private void tryEvict(Cache cache, Object key) {
                try {
                    if (cache != null && key != null) {
                        cache.evict(key);
                    }
                } catch (RuntimeException evictEx) {
                    log.warn("Cache evict failed (cache={}, key={}): {}", cacheName(cache), safeKey(key), evictEx.getMessage());
                }
            }

            private String cacheName(Cache cache) {
                return cache != null ? cache.getName() : "null";
            }

            private String safeKey(Object key) {
                return key != null ? String.valueOf(key) : "null";
            }
        };
    }

    /**
     * 전역 {@link CacheErrorHandler} 만 커스터마이즈한다.
     *
     * <p>{@link org.springframework.cache.annotation.CachingConfigurer#cacheManager()} 등은
     * {@code null} 을 반환해 기본 자동 구성의 {@link CacheManager} 를 그대로 쓴다.</p>
     *
     * @param cacheErrorHandler {@link #cacheErrorHandler()} 로 등록한 빈
     * @return 오류 핸들러만 오버라이드한 설정자
     */
    @Bean
    public org.springframework.cache.annotation.CachingConfigurer cachingConfigurer(CacheErrorHandler cacheErrorHandler) {
        return new org.springframework.cache.annotation.CachingConfigurer() {
            @Override
            public CacheManager cacheManager() {
                return null;
            }

            @Override
            public org.springframework.cache.interceptor.CacheResolver cacheResolver() {
                return null;
            }

            @Override
            public org.springframework.cache.interceptor.KeyGenerator keyGenerator() {
                return null;
            }

            @Override
            public CacheErrorHandler errorHandler() {
                return cacheErrorHandler;
            }
        };
    }
}
