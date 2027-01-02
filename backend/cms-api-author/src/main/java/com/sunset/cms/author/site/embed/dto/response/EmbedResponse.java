package com.sunset.cms.author.site.embed.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 임베드 응답. 외부 사이트에 붙여넣을 코드 조각(snippet)과 헤드리스 JSON 주소,
 * 스크립트 주소를 함께 준다.
 */
public record EmbedResponse(
        Long id,
        String name,
        String contentSlug,
        String contentTitle,
        boolean contentPublished,
        String embedKey,
        List<String> allowedDomains,
        String theme,
        Integer maxWidthPx,
        boolean showTitle,
        boolean enabled,
        Long viewCount,
        LocalDateTime lastViewedAt,
        String snippet,
        String scriptUrl,
        String jsonUrl,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
