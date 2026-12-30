package com.sunset.cms.author.home.dashboard.controller;

import com.sunset.cms.author.home.dashboard.dto.response.DashboardOverviewResponse;
import com.sunset.cms.author.home.dashboard.service.DashboardService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * DashboardController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Dashboard", description = "관리 대시보드 집계 API")
@RestController
@RequestMapping("/api/admin/dashboard")
@Validated
@RequiredArgsConstructor
@PreAuthorize("@perm.has('DASHBOARD','READ')")
public class DashboardController {

    private final DashboardService dashboardService;

    @Operation(summary = "대시보드 통합 개요", description = "대시보드 화면 렌더링에 필요한 모든 집계를 단일 응답으로 조회.")
    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<DashboardOverviewResponse>> overview(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(dashboardService.dashboardOverview(principal)));
    }
}
