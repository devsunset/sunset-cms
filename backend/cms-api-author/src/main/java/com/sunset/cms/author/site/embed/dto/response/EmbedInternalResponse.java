package com.sunset.cms.author.site.embed.dto.response;

import java.time.LocalDateTime;

/** 임베드 조회 행. 연결 콘텐츠 제목과 발행 여부를 함께 준다. */
public record EmbedInternalResponse(
        Long id,
        String name,
        String contentSlug,
        String embedKey,
        String allowedDomains,
        String theme,
        Integer maxWidthPx,
        Boolean showTitle,
        Boolean enabled,
        Long viewCount,
        LocalDateTime lastViewedAt,
        String contentTitle,
        Boolean contentPublished,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
