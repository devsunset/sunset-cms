package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/** GET /contents/{id}/score, POST /contents/{id}/score/evaluate, 이력 항목 */
public record ScoreResponse(
        long contentId,
        int totalScore,
        int maxScore,
        String grade,
        List<GeoScoreItemResponse> items,
        OffsetDateTime evaluatedAt,
        String source) {
}
