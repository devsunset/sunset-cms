package com.sunset.cms.author.content.content.service.support;

import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

/** 콘텐츠 슬러그 검증, 공개 캐시 무효화, 리비전 메타데이터 보정을 담당한다. */
@Service
@RequiredArgsConstructor
public class ContentSlugCacheSupport {

    private static final String METADATA_KEY_CONTENT_TYPE_ID = "contentTypeId";

    private final ContentMapper contentMapper;
    private final CacheManager cacheManager;

    public String resolveAndValidateSlugForCreate(String rawSlug, Long siteNodeId) {
        String normalized = ContentSlug.normalize(rawSlug);
        if (normalized == null) {
            return null;
        }
        validateSlugForSave(normalized, null, siteNodeId);
        return normalized;
    }

    public void validateSlugForSave(String normalized, Long excludeId, Long siteNodeId) {
        if (normalized == null) {
            return;
        }
        if (!ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
        if (contentMapper.countBySlugAndSiteNodeExcludingId(normalized, siteNodeId, excludeId) > 0) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE);
        }
    }

    public void evictPublishCacheBySlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return;
        }
        Cache cache = cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT);
        if (cache != null) {
            cache.evict(slug);
        }
    }

    /**
     * 리비전 메타데이터 JSON에 {@code contentTypeId}를 넣어 API/클라이언트 호환을 유지한다.
     * 유형별 연결 수 집계는 {@code cms_content.content_type_id} 및
     * {@code cms_content_revision.content_type_id}(최신 리비전) 컬럼을 사용한다.
     */
    public Map<String, Object> revisionMetadataWithContentType(
            Map<String, Object> baseMetadata,
            Long contentTypeId) {
        Map<String, Object> m = baseMetadata != null && !baseMetadata.isEmpty()
                ? new HashMap<>(baseMetadata)
                : new HashMap<>();
        if (contentTypeId != null) {
            m.put(METADATA_KEY_CONTENT_TYPE_ID, contentTypeId);
        }
        return m;
    }

}
