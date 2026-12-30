package com.sunset.cms.author.site.css.dto.response;

/**
 * 미리보기 조회 응답. 게시물·메뉴·메인·전체 우선순위로 실제 적용될 테마와
 * 그 근거(scope·targetId), 미리보기용 CSS 본문을 함께 담는다.
 * scope는 백엔드 표기(SITE·HOME·MENU·CONTENT), uiScope는 화면 표기
 * (ALL·MAIN·MENU·POST)로 같은 값의 다른 이름이다.
 */
public record CssThemePreviewResponse(
        Long themeId,
        String name,
        Integer version,
        String contentHash,
        String source,
        String cssUrl,
        String scope,
        String uiScope,
        Long targetId,
        String cssBody) {

    public static CssThemePreviewResponse from(CssThemeResolvedInternalResponse row) {
        return row == null ? null : new CssThemePreviewResponse(
                row.themeId(), row.name(), row.version(), row.contentHash(), row.source(),
                CssThemeResponse.cssUrl(row.contentHash()), row.scope(), uiScope(row.scope()),
                row.targetId(), row.cssBody());
    }

    static String uiScope(String scope) {
        if (scope == null) {
            return null;
        }
        return switch (scope) {
            case "SITE" -> "ALL";
            case "HOME" -> "MAIN";
            case "MENU" -> "MENU";
            case "CONTENT" -> "POST";
            default -> scope;
        };
    }
}
