package com.sunset.cms.author.home.dashboard.dto.response;

import java.time.LocalDate;

/**
 * DashboardDailyCountInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 DashboardDailyCountResponse로 변환해 내보낸다.
 */
public record DashboardDailyCountInternalResponse(
        LocalDate statDate,
        Long count) {}
