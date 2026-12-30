package com.sunset.cms.author.home.dashboard.dto.response;

import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import java.util.List;
/**
 * DashboardOverviewResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record DashboardOverviewResponse(
        DashboardAssetOverviewResponse assetsOverview,
        DashboardContentOverviewResponse contentOverview,
        DashboardUserBreakdownResponse usersBreakdown,
        DeployQueueSummaryResponse deployQueueSummary,
        long myDeployRequestsTotal,
        long inboxUnreadCount,
        DashboardContentTemplateOverviewResponse contentTemplateOverview,
        DashboardContentTaxonomyOverviewResponse contentTaxonomyOverview,
        List<DashboardDailyCountResponse> contentCreatedDaily,
        List<DashboardDailyCountResponse> assetsRegisteredDaily,
        List<DashboardDailyCountResponse> contentViewsDaily) {}
