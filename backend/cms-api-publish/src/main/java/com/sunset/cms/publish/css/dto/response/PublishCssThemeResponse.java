package com.sunset.cms.publish.css.dto.response;

/**
 * 공개 화면에 적용할 CSS 테마 정보.
 * cssUrl(해시 URL)을 stylesheet로 불러오면 본문이 text/css로 내려간다.
 */
public record PublishCssThemeResponse(
        Long themeId,
        String name,
        Integer version,
        String contentHash,
        String cssUrl,
        String scope,
        Long targetId) {

    public static PublishCssThemeResponse from(PublishCssThemeInternalResponse row) {
        return row == null ? null : new PublishCssThemeResponse(
                row.themeId(), row.name(), row.version(), row.contentHash(),
                "/api/publish/css-theme/" + row.contentHash() + ".css", row.scope(), row.targetId());
    }
}
