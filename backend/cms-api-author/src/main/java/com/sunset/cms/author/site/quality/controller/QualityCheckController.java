package com.sunset.cms.author.site.quality.controller;

import com.sunset.cms.author.site.quality.dto.request.QualityCheckRunRequest;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckRunResponse;
import com.sunset.cms.author.site.quality.service.QualityCheckService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * QualityCheckController 클래스.
 *
 * 링크 검사·접근성 점검 API 진입점이다. 메뉴(링크·접근성 점검)와 같은
 * SITE_QUALITY_CHECK 권한 코드를 쓰며, 조회는 READ, 실행은 UPDATE가 필요하다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/quality-checks")
@Tag(name = "QualityChecks", description = "링크 검사·접근성 점검 API")
public class QualityCheckController {
    private final QualityCheckService qualityCheckService;

    @Operation(summary = "링크 검사 마지막 결과 조회", description = "가장 최근 완료된 링크 검사 결과를 반환한다. 실행 이력이 없으면 data가 null이다.")
    @GetMapping("/link-checks/latest")
    @PreAuthorize("@perm.has('SITE_QUALITY_CHECK','READ')")
    public ResponseEntity<ApiResponse<QualityCheckRunResponse>> latestLinkCheck() {
        return ResponseEntity.ok(ApiResponse.ok(qualityCheckService.latest(QualityCheckService.LINK)));
    }

    @Operation(summary = "링크 검사 실행", description = "발행 콘텐츠 본문의 내부·외부 링크를 검사하고 결과를 저장한다.")
    @PostMapping("/link-checks/run")
    @PreAuthorize("@perm.has('SITE_QUALITY_CHECK','UPDATE')")
    public ResponseEntity<ApiResponse<QualityCheckRunResponse>> runLinkCheck(
            @RequestBody(required = false) QualityCheckRunRequest body, Authentication authentication) {
        boolean includeExternal = body == null || body.includeExternal();
        return ResponseEntity.ok(
                ApiResponse.ok(qualityCheckService.runLinkCheck(includeExternal, authentication)));
    }

    @Operation(summary = "접근성 점검 마지막 결과 조회", description = "가장 최근 완료된 접근성 점검 결과를 반환한다. 실행 이력이 없으면 data가 null이다.")
    @GetMapping("/accessibility/latest")
    @PreAuthorize("@perm.has('SITE_QUALITY_CHECK','READ')")
    public ResponseEntity<ApiResponse<QualityCheckRunResponse>> latestAccessibility() {
        return ResponseEntity.ok(ApiResponse.ok(qualityCheckService.latest(QualityCheckService.ACCESSIBILITY)));
    }

    @Operation(summary = "접근성 점검 실행", description = "발행 콘텐츠 블록 기준으로 접근성 문제를 점검하고 결과를 저장한다.")
    @PostMapping("/accessibility/run")
    @PreAuthorize("@perm.has('SITE_QUALITY_CHECK','UPDATE')")
    public ResponseEntity<ApiResponse<QualityCheckRunResponse>> runAccessibility(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(qualityCheckService.runAccessibilityCheck(authentication)));
    }
}
