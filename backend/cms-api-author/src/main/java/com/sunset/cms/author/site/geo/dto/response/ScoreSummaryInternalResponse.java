package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** 콘텐츠별 최신 점수 행. */
public record ScoreSummaryInternalResponse(
        Long contentId,
        String title,
        Integer totalScore,
        Integer maxScore,
        String grade,
        OffsetDateTime evaluatedAt) {
}
