package com.sunset.cms.author.site.css.dto.response;

import java.time.OffsetDateTime;

/** CSS 테마 상세 응답. cssUrl은 공개 해시 URL이라 미리보기·적용 확인에 그대로 쓴다. */
public record CssThemeResponse(
        Long id,
        String name,
        String description,
        String cssBody,
        Integer version,
        String contentHash,
        String cssUrl,
        Long assignmentCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    public static CssThemeResponse from(CssThemeInternalResponse row) {
        return row == null ? null : new CssThemeResponse(
                row.id(), row.name(), row.description(), row.cssBody(), row.version(),
                row.contentHash(), cssUrl(row.contentHash()), row.assignmentCount(),
                row.createdAt(), row.updatedAt());
    }

    static String cssUrl(String contentHash) {
        return contentHash == null ? null : "/api/publish/css-theme/" + contentHash + ".css";
    }
}
