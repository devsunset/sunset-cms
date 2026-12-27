package com.sunset.cms.author.stats.assets.dto.response;

import java.util.List;
/**
 * AdminAssetsStatsOverviewResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record AdminAssetsStatsOverviewResponse(
        Long uploadedCount,
        Long trashedCount,
        Long activeAssetCount,
        Long totalSizeBytes,
        Long imageCount,
        List<AdminStatsDailyCountResponse> uploadedDaily,
        List<AdminStatsDailyCountResponse> trashedDaily,
        List<AdminStatsLabelCountResponse> mimeDistribution,
        List<AdminStatsLabelCountResponse> contentTemplateUsageDistribution,
        List<AdminStatsLabelCountResponse> contentTaxonomyGroupUsageDistribution,
        List<AdminAssetMimeStatsRowResponse> mimeRows) {}
