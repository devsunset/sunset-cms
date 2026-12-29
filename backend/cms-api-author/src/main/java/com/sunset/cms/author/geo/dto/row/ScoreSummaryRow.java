package com.sunset.cms.author.geo.dto.row;

import java.time.OffsetDateTime;

/** 콘텐츠별 최신 점수 행. */
public record ScoreSummaryRow(
        Long contentId,
        String title,
        Integer totalScore,
        Integer maxScore,
        String grade,
        OffsetDateTime evaluatedAt) {
}
