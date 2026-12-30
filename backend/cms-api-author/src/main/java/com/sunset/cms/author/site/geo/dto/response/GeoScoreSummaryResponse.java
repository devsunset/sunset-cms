package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** GET /scores 항목(콘텐츠별 최신 평가) */
public record GeoScoreSummaryResponse(
        long contentId,
        String title,
        int totalScore,
        int maxScore,
        String grade,
        OffsetDateTime evaluatedAt) {
}
