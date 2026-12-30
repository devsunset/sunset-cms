package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** 인용 질의 세트 항목 */
public record CitationQueryResponse(
        long id,
        String engine,
        String queryText,
        Long contentId,
        boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
