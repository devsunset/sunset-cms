package com.sunset.cms.publish.content.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentInternalResponse;
import com.sunset.cms.publish.content.dto.response.SiteTreeNodeInternalResponse;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import java.util.List;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/**
 * Redis 중단 시 공개 조회가 캐시 예외로 실패하지 않고 DB로 폴백하는지 고정한다.
 * (CI redis-recovery: 공개 조회가 60초 매달리던 장애의 회귀 방지. 실제 중단/복구는 CI에서 검증.)
 */
class PublishServiceRedisFailureTest {

    private final PublishMapper publishMapper = mock(PublishMapper.class);
    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOps = mock(ValueOperations.class);
    @SuppressWarnings("unchecked")
    private final ObjectProvider<StringRedisTemplate> provider = mock(ObjectProvider.class);
    private final PublishService service = new PublishService(publishMapper, provider, new ObjectMapper());

    private final ContentInternalResponse dbRow = new ContentInternalResponse(
            1L, "제목", "hello", Map.of(), "PUBLISHED", null, null, "admin",
            null, null, 1, null, null, null, "", null, null, null, null, null, null);

    @BeforeEach
    void setUp() {
        when(provider.getIfAvailable()).thenReturn(redisTemplate);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(publishMapper.selectPublishedBySlug("hello")).thenReturn(dbRow);
    }

    @Test
    void cacheGetFailureFallsBackToDbAndSkipsCacheWrite() {
        when(valueOps.get(anyString()))
                .thenThrow(new RedisConnectionFailureException("redis down"));

        assertThat(service.findPublishedBySlug("hello")).isEqualTo(ContentResponse.from(dbRow));
        verify(valueOps, never()).set(anyString(), anyString(), any(Duration.class));
    }

    @Test
    void siteTreeMapsRowsToResponses() {
        when(valueOps.get(anyString())).thenReturn(null);
        when(publishMapper.selectSiteTree()).thenReturn(List.of(
                new SiteTreeNodeInternalResponse(1L, null, "홈", "", "FOLDER", "APP_SCREEN", "HOME_MAIN", 0, java.util.Map.of("en", "Home")),
                new SiteTreeNodeInternalResponse(2L, 1L, "서비스", "service", "FOLDER", "APP_SCREEN", "SECTION_HUB", 1, null)));

        var tree = service.findSiteTree();

        assertThat(tree).hasSize(2);
        assertThat(tree.get(1).parentId()).isEqualTo(1L);
        assertThat(tree.get(1).bindingRef()).isEqualTo("SECTION_HUB");
        assertThat(tree.get(0).nameI18n()).containsEntry("en", "Home");
    }

    @Test
    void cacheWriteFailureStillReturnsDbContent() {
        when(valueOps.get(anyString())).thenReturn(null);
        org.mockito.Mockito.doThrow(new RedisConnectionFailureException("redis down"))
                .when(valueOps).set(anyString(), anyString(), any(Duration.class));

        assertThat(service.findPublishedBySlug("hello")).isEqualTo(ContentResponse.from(dbRow));
    }
}
