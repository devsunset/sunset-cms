package com.sunset.cms.worker.processing.deploy;

import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.worker.processing.deploy.dto.response.ContentDeployInternalResponse;
import com.sunset.cms.worker.processing.deploy.mapper.ContentDeployMapper;
import com.sunset.cms.worker.processing.deploy.service.ContentElasticsearchIndexService;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/** 발행 후처리 이벤트의 공개 캐시 무효화와 검색 색인 동기화를 담당한다. */
@Service
@RequiredArgsConstructor
@Slf4j
public class ContentDeployCacheSearchService {

    private static final String SERVICE_PUBLISHED = "PUBLISHED";
    private static final String PAYLOAD_KEY_SLUG = "slug";
    private static final String PUB_CACHE_PREFIX = "cms:pub:";
    private static final String PUB_CACHE_CONTENT_SLUG_PREFIX = PUB_CACHE_PREFIX + "content:slug:";

    private final ContentDeployMapper contentDeployMapper;
    private final CacheManager cacheManager;
    private final ContentElasticsearchIndexService elasticsearchIndexService;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final ObjectProvider<MeterRegistry> meterRegistryProvider;

    /** 공개 프론트(Next) 주소. 비어 있으면 프론트 캐시 무효화를 건너뛴다. */
    @org.springframework.beans.factory.annotation.Value(
            "${cms.worker.publish-frontend.url:}")
    private String publishFrontendUrl;

    /** 프론트 /api/revalidate 공유 비밀. 프론트 CMS_REVALIDATE_SECRET과 같은 값. */
    @org.springframework.beans.factory.annotation.Value(
            "${cms.worker.publish-frontend.revalidate-secret:}")
    private String revalidateSecret;

    public boolean handleContentRemovedEvent(ContentDeployInternalResponse row) {
        boolean esOk = true;
        Long contentId = row.aggregateId();
        if (contentId != null) {
            try {
                elasticsearchIndexService.deleteContent(contentId);
            } catch (BusinessException e) {
                esOk = false;
                log.warn("[CONTENT-DEPLOY] ES delete business failure (contentId={}): {}", contentId, e.getMessage());
            } catch (RuntimeException e) {
                esOk = false;
                log.warn("[CONTENT-DEPLOY] ES delete runtime failure (contentId={}): {}", contentId, e.getMessage());
            }
        }
        Map<String, Object> payload = row.payload() != null ? row.payload() : Map.of();
        Object slug = payload.get("slug");
        if (slug != null && !slug.toString().isBlank()) {
            org.springframework.cache.Cache cache = cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT);
            if (cache != null) {
                cache.evict(slug.toString());
                log.debug("[CONTENT-DEPLOY] Evicted publish cache by slug={}", slug);
            }
        }
        return esOk;
    }

    public boolean reindexContentForSearch(Long contentId) {
        if (contentId == null) {
            return true;
        }
        ContentResponse content = ContentResponse.from(contentDeployMapper.selectById(contentId));
        if (content == null || !SERVICE_PUBLISHED.equals(content.serviceStatus())
                || (content.expiresAt() != null && !content.expiresAt().isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC)))) {
            // 발행 이벤트가 도착하기 전에 취소/삭제된 경우 등: 색인에 남은 문서를 제거한다.
            log.warn("[CONTENT-DEPLOY] Remove ES doc instead of indexing: contentId={} serviceStatus={}",
                    contentId, content != null ? content.serviceStatus() : null);
            return deleteFromSearch(contentId);
        }
        try {
            Map<String, Object> doc = elasticsearchIndexService.buildContentDocument(content);
            elasticsearchIndexService.indexContent(contentId, doc);
            return true;
        } catch (BusinessException e) {
            log.warn("[CONTENT-DEPLOY] ES index business failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] ES index runtime failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        }
    }

    private boolean deleteFromSearch(Long contentId) {
        try {
            elasticsearchIndexService.deleteContent(contentId);
            return true;
        } catch (BusinessException e) {
            log.warn("[CONTENT-DEPLOY] ES delete business failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] ES delete runtime failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        }
    }

    public void recordUnknownEventMetric(String eventType) {
        MeterRegistry registry = meterRegistryProvider != null
                ? meterRegistryProvider.getIfAvailable() : null;
        if (registry == null) {
            return;
        }
        String tag = eventType != null && !eventType.isBlank() ? eventType.trim() : "null";
        if (tag.length() > 64) {
            tag = tag.substring(0, 64);
        }
        registry.counter("cms.content.deploy.unknown.event", "event_type", tag).increment();
    }

    public void evictPublishCacheEntryForSlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return;
        }
        Cache cache = cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT);
        if (cache != null) {
            cache.evict(slug);
        }
    }

    public void evictPublishPublicCache(ContentDeployInternalResponse row) {
        // Next 데이터 캐시도 함께 만료시킨다. 그러지 않으면 삭제·만료·예약 발행이
        // 프론트 fetch 캐시(60~180초)와 nginx HTML 캐시에 수 분간 남는다.
        notifyPublishFrontendRevalidate();
        String slug = resolveSlugForEvent(row);
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template == null) {
            return;
        }
        if (slug != null && !slug.isBlank()) {
            template.delete(PUB_CACHE_CONTENT_SLUG_PREFIX + slug);
        }
        deleteByPattern(template, PUB_CACHE_PREFIX + "content:path:*");
        deleteByPattern(template, PUB_CACHE_PREFIX + "list:pathPrefix:*");
        deleteByPattern(template, PUB_CACHE_PREFIX + "modules:top:*");
        deleteByPattern(template, PUB_CACHE_PREFIX + "site:tree:*");
    }

    private void notifyPublishFrontendRevalidate() {
        if (publishFrontendUrl == null || publishFrontendUrl.isBlank()
                || revalidateSecret == null || revalidateSecret.isBlank()) {
            return;
        }
        try {
            java.net.http.HttpClient client = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(java.time.Duration.ofSeconds(2))
                    .build();
            java.net.http.HttpRequest request = java.net.http.HttpRequest.newBuilder()
                    .uri(java.net.URI.create(
                            publishFrontendUrl.replaceAll("/+$", "") + "/api/revalidate"))
                    .timeout(java.time.Duration.ofSeconds(3))
                    .header("x-cms-revalidate-secret", revalidateSecret)
                    .POST(java.net.http.HttpRequest.BodyPublishers.noBody())
                    .build();
            java.net.http.HttpResponse<Void> response = client.send(
                    request, java.net.http.HttpResponse.BodyHandlers.discarding());
            if (response.statusCode() >= 300) {
                log.warn("[CONTENT-DEPLOY] publish frontend revalidate rejected: status={}",
                        response.statusCode());
            }
        } catch (Exception e) {
            // 프론트 무효화 실패가 발행 후처리를 막지 않는다(시간 기반 revalidate 폴백).
            log.warn("[CONTENT-DEPLOY] publish frontend revalidate failed: {}", e.getMessage());
        }
    }

    private String resolveSlugForEvent(ContentDeployInternalResponse row) {
        Map<String, Object> payload = row.payload() != null ? row.payload() : Map.of();
        Object payloadSlug = payload.get(PAYLOAD_KEY_SLUG);
        if (payloadSlug != null && !payloadSlug.toString().isBlank()) {
            return payloadSlug.toString().trim();
        }
        Long contentId = row.aggregateId();
        if (contentId == null) {
            return null;
        }
        ContentResponse content = ContentResponse.from(contentDeployMapper.selectById(contentId));
        if (content == null || content.slug() == null || content.slug().isBlank()) {
            return null;
        }
        return content.slug().trim();
    }

    private static void deleteByPattern(StringRedisTemplate template, String pattern) {
        Set<String> keys = template.keys(pattern);
        if (keys == null || keys.isEmpty()) {
            return;
        }
        template.delete(keys);
    }
}
