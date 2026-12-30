package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** 인용 기록 항목 */
public record CitationRecordResponse(
        long id,
        Long queryId,
        String engine,
        String queryText,
        Long contentId,
        boolean cited,
        String citedUrl,
        OffsetDateTime checkedAt,
        String note,
        String source,
        OffsetDateTime createdAt) {
}
