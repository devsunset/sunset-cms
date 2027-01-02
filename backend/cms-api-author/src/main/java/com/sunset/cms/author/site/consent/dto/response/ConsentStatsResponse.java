package com.sunset.cms.author.site.consent.dto.response;

/** 동의 기록 집계. consentRate는 동의/(동의+거부) 비율(0~1), 기록이 없으면 null. */
public record ConsentStatsResponse(
        long grantCount,
        long denyCount,
        long withdrawCount,
        long totalCount,
        Double consentRate) {
}
