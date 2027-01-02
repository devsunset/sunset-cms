package com.sunset.cms.author.system.health.controller;

import com.sunset.cms.author.system.health.dto.response.SiteHealthRunResponse;
import com.sunset.cms.author.system.health.service.SiteHealthService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 사이트 상태 점검 API. 조회와 점검 실행 권한을 분리한다. */
@Tag(name = "Site Health", description = "사이트 상태 점검 API")
@RestController
@RequestMapping("/api/admin/system/health")
@RequiredArgsConstructor
public class SiteHealthController {

    private final SiteHealthService siteHealthService;

    @Operation(summary = "최근 상태 점검 결과", description = "이력이 없으면 data가 null이다.")
    @GetMapping("/latest")
    @PreAuthorize("@perm.has('SYSTEM_HEALTH','READ')")
    public ResponseEntity<ApiResponse<SiteHealthRunResponse>> latest() {
        return ResponseEntity.ok(ApiResponse.ok(siteHealthService.latest()));
    }

    @Operation(summary = "상태 점검 이력")
    @GetMapping("/history")
    @PreAuthorize("@perm.has('SYSTEM_HEALTH','READ')")
    public ResponseEntity<ApiResponse<List<SiteHealthRunResponse>>> history(
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(ApiResponse.ok(siteHealthService.recent(limit)));
    }

    @Operation(summary = "상태 점검 실행",
            description = "DB·Redis·검색·스토리지·worker·공개/관리자 응답을 실제로 점검한다.")
    @PostMapping("/run")
    @PreAuthorize("@perm.has('SYSTEM_HEALTH','UPDATE')")
    public ResponseEntity<ApiResponse<SiteHealthRunResponse>> run(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(siteHealthService.runCheck(principal)));
    }
}
