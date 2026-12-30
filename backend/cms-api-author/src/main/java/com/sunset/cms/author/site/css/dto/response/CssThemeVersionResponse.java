package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/** CSS 테마 버전 이력 응답. current는 현재 테마 버전과 같은 행이다. */
public record CssThemeVersionResponse(
        Long id,
        Long themeId,
        Integer version,
        String cssBody,
        String contentHash,
        String note,
        String createdBy,
        OffsetDateTime createdAt,
        boolean current) {

    public static CssThemeVersionResponse from(
            CssThemeVersionInternalResponse row, Integer currentVersion) {
        return row == null ? null : new CssThemeVersionResponse(
                row.id(), row.themeId(), row.version(), row.cssBody(), row.contentHash(),
                row.note(), row.createdBy(), row.createdAt(),
                currentVersion != null && currentVersion.equals(row.version()));
    }

    public static List<CssThemeVersionResponse> fromList(
            List<CssThemeVersionInternalResponse> rows, Integer currentVersion) {
        return rows == null ? List.of()
                : rows.stream().map(row -> from(row, currentVersion)).toList();
    }
}
