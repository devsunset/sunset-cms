package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;

/** CSS 테마 버전 이력 조회 행(매퍼 전용). */
public record CssThemeVersionInternalResponse(
        Long id,
        Long themeId,
        Integer version,
        String cssBody,
        String contentHash,
        String note,
        String createdBy,
        OffsetDateTime createdAt) {}
