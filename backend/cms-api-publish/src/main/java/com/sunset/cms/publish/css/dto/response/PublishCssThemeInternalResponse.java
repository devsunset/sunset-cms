package com.sunset.cms.publish.css.dto.response;

/** 우선순위 해석으로 선택된 테마 행(매퍼 전용). scope·targetId는 실제로 적용된 할당이다. */
public record PublishCssThemeInternalResponse(
        Long themeId,
        String name,
        String cssBody,
        Integer version,
        String contentHash,
        String scope,
        Long targetId) {}
