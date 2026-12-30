package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;

/** CSS 테마 조회 행(매퍼 전용). */
public record CssThemeInternalResponse(
        Long id,
        String name,
        String description,
        String cssBody,
        Integer version,
        String contentHash,
        String source,
        Long assignmentCount,
        Long cssSizeBytes,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {}
