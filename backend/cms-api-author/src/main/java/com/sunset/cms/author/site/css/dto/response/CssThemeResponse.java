package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;

/** CSS 테마 상세 응답. source는 SAMPLE·UPLOAD·MANUAL 중 생성 시 확정된 출처다. */
public record CssThemeResponse(
        Long id,
        String name,
        String description,
        String cssBody,
        Integer version,
        String contentHash,
        String source,
        String cssUrl,
        Long assignmentCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    public static CssThemeResponse from(CssThemeInternalResponse row) {
        return row == null ? null : new CssThemeResponse(
                row.id(), row.name(), row.description(), row.cssBody(), row.version(),
                row.contentHash(), row.source(), cssUrl(row.contentHash()), row.assignmentCount(),
                row.createdAt(), row.updatedAt());
    }

    static String cssUrl(String contentHash) {
        return contentHash == null ? null : "/api/publish/css-theme/" + contentHash + ".css";
    }
}
