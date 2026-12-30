package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/** CSS 테마 할당 응답. scope: SITE 전체, HOME 메인, MENU 공개 메뉴, CONTENT 게시물. */
public record CssThemeAssignmentResponse(
        Long id,
        String scope,
        Long targetId,
        String targetLabel,
        Long themeId,
        String themeName,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    public static CssThemeAssignmentResponse from(CssThemeAssignmentInternalResponse row) {
        return row == null ? null : new CssThemeAssignmentResponse(
                row.id(), row.scope(), row.targetId(), row.targetLabel(), row.themeId(),
                row.themeName(), row.createdAt(), row.updatedAt());
    }

    public static List<CssThemeAssignmentResponse> fromList(List<CssThemeAssignmentInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(CssThemeAssignmentResponse::from).toList();
    }
}
