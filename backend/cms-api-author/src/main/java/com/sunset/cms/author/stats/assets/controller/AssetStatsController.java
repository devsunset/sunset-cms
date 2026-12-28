package com.sunset.cms.author.stats.assets.controller;

import com.sunset.cms.author.stats.assets.service.AssetStatsService;
import com.sunset.cms.author.stats.assets.dto.response.AdminAssetsStatsOverviewResponse;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * AssetStatsController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Asset stats", description = "자산 통계 메뉴 집계 API")
@RestController
@RequestMapping("/api/admin/stats/assets")
@Validated
@RequiredArgsConstructor
@PreAuthorize("@perm.has('RBAC_ADMIN','READ')")
public class AssetStatsController {

    private final AssetStatsService assetStatsService;

    @Operation(summary = "자산 통계 개요", description = "자산 통계 메뉴 화면 집계 데이터")
    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<AdminAssetsStatsOverviewResponse>> overview(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(assetStatsService.overview(principal, from, to)));
    }
}
