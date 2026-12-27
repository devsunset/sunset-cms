package com.sunset.cms.author.stats.content.dto.response;

import java.util.List;
/**
 * AdminContentStatsOverviewResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record AdminContentStatsOverviewResponse(
        Long totalCreated,
        Long totalPublished,
        Long pendingCount,
        Long rejectedCount,
        List<AdminStatsDailyCountResponse> createdDaily,
        List<AdminStatsDailyCountResponse> publishedDaily,
        List<AdminStatsLabelCountResponse> statusDistribution,
        List<AdminStatsLabelCountResponse> workflowStatusDistribution,
        List<AdminContentTypeStatsRowResponse> typeRows,
        List<AdminContentTaxonomyHierarchyRowResponse> taxonomyHierarchyRows) {}
