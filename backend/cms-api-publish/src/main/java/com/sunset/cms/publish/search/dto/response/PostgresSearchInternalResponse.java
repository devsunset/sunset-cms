package com.sunset.cms.publish.search.dto.response;

import java.time.OffsetDateTime;

/** PostgreSQL 직접 검색 행(내부용). */
public record PostgresSearchInternalResponse(
        Long id,
        String title,
        String slug,
        String summary,
        String status,
        OffsetDateTime createdAt) {
}
