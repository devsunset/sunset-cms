package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/** CSS 테마 목록 응답. 본문 대신 크기와 적용 건수만 담아 목록을 가볍게 유지한다. */
public record CssThemeListItemResponse(
        Long id,
        String name,
        String description,
        Integer version,
        String contentHash,
        String source,
        String cssUrl,
        Long cssSizeBytes,
        Long assignmentCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    public static CssThemeListItemResponse from(CssThemeInternalResponse row) {
        return row == null ? null : new CssThemeListItemResponse(
                row.id(), row.name(), row.description(), row.version(), row.contentHash(), row.source(),
                CssThemeResponse.cssUrl(row.contentHash()), row.cssSizeBytes(), row.assignmentCount(),
                row.createdAt(), row.updatedAt());
    }

    public static List<CssThemeListItemResponse> fromList(List<CssThemeInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(CssThemeListItemResponse::from).toList();
    }
}
