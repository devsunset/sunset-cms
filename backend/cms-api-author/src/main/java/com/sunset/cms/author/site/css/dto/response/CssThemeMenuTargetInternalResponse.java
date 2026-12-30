package com.sunset.cms.author.site.css.dto.response;

/** CSS 테마 메뉴 할당 대상 조회 행(매퍼 전용). */
public record CssThemeMenuTargetInternalResponse(
        Long id,
        Long parentId,
        String name,
        String path,
        Integer sortOrder,
        String status) {}
