package com.sunset.cms.author.geo.dto.row;

import java.time.OffsetDateTime;

/** 인용 질의 행. */
public record CitationQueryRow(
        Long id,
        String engine,
        String queryText,
        Long contentId,
        Boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
