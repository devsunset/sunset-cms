package com.sunset.cms.publish.embed.dto.response;

import java.util.List;
import java.util.Map;

/**
 * 토큰 인증 헤드리스 콘텐츠 JSON. 요약·본문 문단과 원본 블록(metadata.blocks)을
 * 함께 제공해 외부 시스템이 자체 렌더링할 수 있게 한다.
 */
public record HeadlessContentResponse(
        Long id,
        String title,
        String slug,
        String summary,
        List<String> paragraphs,
        List<Map<String, Object>> blocks,
        String publishedAt,
        String canonicalPath) {
}
