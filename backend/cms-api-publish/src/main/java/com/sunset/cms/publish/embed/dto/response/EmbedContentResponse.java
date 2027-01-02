package com.sunset.cms.publish.embed.dto.response;

import java.util.List;

/**
 * 헤드리스 임베드 JSON. 외부 사이트가 자체 디자인으로 렌더링할 수 있게
 * 제목·요약·본문 문단과 표시 설정을 함께 준다.
 */
public record EmbedContentResponse(
        String embedKey,
        String title,
        String slug,
        String summary,
        List<String> paragraphs,
        String publishedAt,
        String canonicalPath,
        String theme,
        Integer maxWidthPx,
        boolean showTitle) {
}
