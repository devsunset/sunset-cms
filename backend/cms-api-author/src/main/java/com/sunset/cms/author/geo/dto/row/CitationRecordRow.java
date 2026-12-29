package com.sunset.cms.author.geo.dto.row;

import java.time.OffsetDateTime;

/** 인용 기록 행. */
public record CitationRecordRow(
        Long id,
        Long queryId,
        String engine,
        String queryText,
        Long contentId,
        Boolean cited,
        String citedUrl,
        OffsetDateTime checkedAt,
        String note,
        String source,
        OffsetDateTime createdAt) {
}
