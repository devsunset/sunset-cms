package com.sunset.cms.author.site.seo.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * SeoGeoConfigInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 SeoGeoConfigResponse로 변환해 내보낸다.
 */
public record SeoGeoConfigInternalResponse(
        Long id,
        String siteKey,
        Map<String, Object> configJson,
        Long version,
        OffsetDateTime updatedAt,
        String updatedBy) {}
