package com.sunset.cms.infra.siteconfig.dto.response;

/** 동의 기록 집계(전체 기간). */
public record ConsentStatsInternalResponse(
        long grantCount,
        long denyCount,
        long withdrawCount,
        long totalCount) {
}
