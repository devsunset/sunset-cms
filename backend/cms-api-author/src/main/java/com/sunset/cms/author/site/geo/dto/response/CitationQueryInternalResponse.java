package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** 인용 질의 행. */
public record CitationQueryInternalResponse(
        Long id,
        String engine,
        String queryText,
        Long contentId,
        Boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
