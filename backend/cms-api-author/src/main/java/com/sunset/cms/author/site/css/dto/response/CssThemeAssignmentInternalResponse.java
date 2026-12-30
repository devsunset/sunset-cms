package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;

/** CSS 테마 할당 조회 행(매퍼 전용). targetLabel은 메뉴 경로·게시물 제목 등 표시용 이름이다. */
public record CssThemeAssignmentInternalResponse(
        Long id,
        String scope,
        Long targetId,
        String targetLabel,
        Long themeId,
        String themeName,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {}
