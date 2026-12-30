package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** 인용 기록 행. */
public record CitationRecordInternalResponse(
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
