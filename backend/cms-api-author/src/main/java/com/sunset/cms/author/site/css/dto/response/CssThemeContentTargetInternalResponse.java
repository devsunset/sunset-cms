package com.sunset.cms.author.site.css.dto.response;

/** CSS 테마 게시물 할당 대상 조회 행(매퍼 전용). */
public record CssThemeContentTargetInternalResponse(
        Long id,
        String slug,
        String title,
        Long siteNodeId,
        String siteNodePath,
        String serviceStatus) {}
