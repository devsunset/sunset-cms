package com.sunset.cms.author.site.css.dto.response;

import java.util.List;

/**
 * CSS 테마 메뉴 할당 대상 응답. SITE_CSS_THEME 조회 권한만으로 메뉴
 * 선택지를 만들 수 있게 최소 정보만 담는다. path는 선행 '/' 없는 전체 경로다.
 */
public record CssThemeMenuTargetResponse(
        Long id,
        Long parentId,
        String name,
        String path,
        Integer sortOrder,
        String status) {

    public static CssThemeMenuTargetResponse from(CssThemeMenuTargetInternalResponse row) {
        return row == null ? null : new CssThemeMenuTargetResponse(
                row.id(), row.parentId(), row.name(), row.path(), row.sortOrder(), row.status());
    }

    public static List<CssThemeMenuTargetResponse> fromList(
            List<CssThemeMenuTargetInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(CssThemeMenuTargetResponse::from).toList();
    }
}
