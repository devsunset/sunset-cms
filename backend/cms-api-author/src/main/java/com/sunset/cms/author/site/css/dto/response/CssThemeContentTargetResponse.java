package com.sunset.cms.author.site.css.dto.response;

/**
 * CSS 테마 게시물 할당 대상 응답. slug로 찾은 게시물 id를 할당에 쓴다.
 * 같은 slug가 여러 메뉴 아래 있으면 서버가 409로 알리므로, 그때는
 * siteNodeId를 함께 보내 대상을 특정한다.
 */
public record CssThemeContentTargetResponse(
        Long id,
        String slug,
        String title,
        Long siteNodeId,
        String siteNodePath,
        String serviceStatus) {

    public static CssThemeContentTargetResponse from(CssThemeContentTargetInternalResponse row) {
        return row == null ? null : new CssThemeContentTargetResponse(
                row.id(), row.slug(), row.title(), row.siteNodeId(),
                row.siteNodePath(), row.serviceStatus());
    }
}
