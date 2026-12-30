package com.sunset.cms.author.site.geo.dto.response;

/** 점수 항목 1건. */
public record GeoScoreItemResponse(
        String key,
        String label,
        int score,
        int maxScore,
        String evidence,
        String guidance) {
}
