package com.sunset.cms.publish.embed.dto.response;

/** 임베드 정의 조회 행(publish 제공용). */
public record EmbedDefinitionInternalResponse(
        Long id,
        String name,
        String contentSlug,
        String embedKey,
        String allowedDomains,
        String theme,
        Integer maxWidthPx,
        Boolean showTitle,
        Boolean enabled) {
}
