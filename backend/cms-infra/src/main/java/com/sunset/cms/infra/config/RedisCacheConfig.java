package com.sunset.cms.infra.config;

import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import lombok.extern.slf4j.Slf4j;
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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;

/**
 * Spring Cache 추상화의 <b>Redis 백엔드</b> 설정입니다.
 * <p><b>직렬화:</b> 값은 Jackson 기반 {@link GenericJackson2JsonRedisSerializer}를 쓰며,
 * 타입 정보를 JSON에 포함하기 위해 default typing을 제한적으로 허용합니다(허용 클래스만 화이트리스트).</p>
 * <p><b>캐시 이름 버전:</b> {@link #CACHE_CONTENT}처럼 {@code content:v4} 형태로 올리면
 * 발행 시 구버전 캐시 포맷과 충돌할 가능성을 줄입니다.</p>
 * <p><b>오류 처리:</b> {@link #cacheErrorHandler()}에서 Redis 역직렬화 실패 시 전체 요청이 500이 되지 않도록
 * 캐시 미스로 처리하거나 evict를 시도합니다.</p>
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "true", matchIfMissing = true)
@Slf4j
/**
 * RedisCacheConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class RedisCacheConfig {

    /**
     * 캐시 값 직렬화 포맷 변경/호환성 이슈(예: @class 포함 여부) 시,
     * 기존 캐시를 안전하게 무시하기 위해 캐시명을 버전업한다.
     */
    public static final String CACHE_CONTENT = "content:v4";

    @Value("${cache.content-ttl-minutes:10}")
    private long contentTtlMinutes;

    @Bean
    public CacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        ObjectMapper om = new ObjectMapper();
        om.registerModule(new JavaTimeModule());
        om.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        BasicPolymorphicTypeValidator validator = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType(java.util.Map.class)
                .allowIfSubType(java.util.HashMap.class)
                .allowIfSubType(com.sunset.cms.common.dto.response.ContentResponse.class)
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
     * Redis에 남아있는 구버전/불일치 포맷 캐시 값으로 인해 역직렬화가 실패하면
     * 전체 요청이 500으로 떨어질 수 있다.
     * - GET 오류: 캐시 미스로 처리 + 해당 키 evict(best-effort)
     * - PUT/EVICT/CLEAR 오류: 로깅 후 무시(애플리케이션 로직 우선)
     */
    @Bean
    public CacheErrorHandler cacheErrorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Cache GET error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
                tryEvict(cache, key);
                // swallow -> treat as cache miss
            }

            @Override
            public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
                log.warn("Cache PUT error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
                // swallow
            }

            @Override
            public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Cache EVICT error (cache={}, key={}): {}", cacheName(cache), safeKey(key), exception.getMessage());
                // swallow
            }

            @Override
            public void handleCacheClearError(RuntimeException exception, Cache cache) {
                log.warn("Cache CLEAR error (cache={}): {}", cacheName(cache), exception.getMessage());
                // swallow
            }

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
     * {@link org.springframework.cache.annotation.EnableCaching}가 사용할 커스텀 {@link CacheErrorHandler}만 넘기기 위한 훅입니다.
     * <p>{@link CacheManager}는 위의 {@link #cacheManager} 빈이 자동으로 주입되므로 여기서는 {@code null}을 반환합니다.</p>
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
