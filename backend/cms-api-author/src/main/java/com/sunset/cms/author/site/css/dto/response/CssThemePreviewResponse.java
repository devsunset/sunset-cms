package com.sunset.cms.author.site.css.dto.response;

/**
 * 미리보기 조회 응답. 게시물·메뉴·메인·전체 우선순위로 실제 적용될 테마와
 * 그 근거(scope·targetId), 미리보기용 CSS 본문을 함께 담는다.
 */
public record CssThemePreviewResponse(
        Long themeId,
        String name,
        Integer version,
        String contentHash,
        String cssUrl,
        String scope,
        Long targetId,
        String cssBody) {

    public static CssThemePreviewResponse from(CssThemeResolvedInternalResponse row) {
        return row == null ? null : new CssThemePreviewResponse(
                row.themeId(), row.name(), row.version(), row.contentHash(),
                CssThemeResponse.cssUrl(row.contentHash()), row.scope(), row.targetId(), row.cssBody());
    }
}
