package com.sunset.cms.publish.seo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.publish.seo.dto.response.SeoArtifactInternalResponse;
import com.sunset.cms.publish.seo.mapper.SeoArtifactPublishMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/**
 * Redis 중단 시 sitemap/robots 등 공개 파일 조회가 DB/기본값으로 폴백하는지 고정한다.
 */
class SeoPublicFileServiceRedisFailureTest {

    private final SeoArtifactPublishMapper mapper = mock(SeoArtifactPublishMapper.class);
    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOps = mock(ValueOperations.class);
    @SuppressWarnings("unchecked")
    private final ObjectProvider<StringRedisTemplate> provider = mock(ObjectProvider.class);
    private final SeoPublicFileService service = new SeoPublicFileService(mapper, provider);

    @BeforeEach
    void setUp() {
        when(provider.getIfAvailable()).thenReturn(redisTemplate);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.get(anyString()))
                .thenThrow(new RedisConnectionFailureException("redis down"));
    }

    @Test
    void cacheGetFailureFallsBackToDbAndSkipsCacheWrite() {
        when(mapper.selectBySiteKeyTypeAndKey("DEFAULT", "ROBOTS_TXT", "default"))
                .thenReturn(new SeoArtifactInternalResponse("DEFAULT", "ROBOTS_TXT", "default",
                        "User-agent: *\nDisallow: /private\n", "sum", null));

        assertThat(service.getRobotsTxt("https://example.com"))
                .isEqualTo("User-agent: *\nDisallow: /private\n");
        verify(valueOps, never()).set(anyString(), anyString());
    }

    @Test
    void cacheGetFailureWithoutDbRowReturnsFallback() {
        when(mapper.selectBySiteKeyTypeAndKey("DEFAULT", "ROBOTS_TXT", "default")).thenReturn(null);

        assertThat(service.getRobotsTxt("https://example.com"))
                .contains("Sitemap: https://example.com/sitemap.xml");
    }
}
