package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * 점수 이력 행. items는 기존 JsonbTypeHandler(Map 전용)를 재사용하기 위해
 * {@code {"items":[...]}} 객체 형태로 저장한다.
 */
public record ScoreHistoryInternalResponse(
        Long contentId,
        Integer totalScore,
        Integer maxScore,
        String grade,
        Map<String, Object> items,
        OffsetDateTime evaluatedAt) {
}
