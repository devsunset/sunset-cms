package com.sunset.cms.author.site.embed.dto.request;

/** cms_content_embed 등록·수정 내부 파라미터. */
public record EmbedWriteInternalRequest(
        Long id,
        String name,
        String contentSlug,
        String embedKey,
        String allowedDomains,
        String theme,
        int maxWidthPx,
        boolean showTitle,
        boolean enabled,
        String actorUserId) {
}
