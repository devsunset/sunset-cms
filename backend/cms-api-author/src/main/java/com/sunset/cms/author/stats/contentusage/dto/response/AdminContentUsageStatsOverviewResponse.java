package com.sunset.cms.author.stats.contentusage.dto.response;

import java.util.List;
/**
 * AdminContentUsageStatsOverviewResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record AdminContentUsageStatsOverviewResponse(
        Long totalViewsInRange,
        Long viewedContentCount,
        Long averageDailyViews,
        Long peakDailyViews,
        List<AdminStatsDailyCountResponse> viewsDaily,
        List<AdminStatsLabelCountResponse> referrerDistribution,
        List<AdminStatsLabelCountResponse> deviceDistribution,
        List<AdminStatsLabelCountResponse> mobileDistribution,
        List<AdminStatsLabelCountResponse> templateViewDistribution,
        List<AdminStatsLabelCountResponse> taxonomyGroupViewDistribution,
        List<AdminStatsLabelCountResponse> taxonomyPathViewDistribution,
        List<AdminContentUsageTopContentRowResponse> topContentRows) {}
