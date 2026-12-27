package com.sunset.cms.author.site.seo.controller;

import com.sunset.cms.author.site.seo.dto.request.SeoGeoConfigUpdateRequest;
import com.sunset.cms.author.site.seo.dto.response.SeoGeoConfigResponse;
import com.sunset.cms.author.site.seo.service.SeoGeoConfigService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * SeoGeoConfigController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "SEO/GEO Config", description = "SEO/GEO 메타 설정 관리 API")
@RestController
@RequestMapping("/api/admin/site/seo-geo-settings")
@RequiredArgsConstructor
public class SeoGeoConfigController {

    private final SeoGeoConfigService seoGeoConfigService;

    @Operation(summary = "SEO/GEO 설정 조회", description = "siteKey 단위 SEO/GEO 설정 JSON 조회")
    @GetMapping
    @PreAuthorize("@perm.has('SEO_GEO_SETTINGS','READ')")
    public ResponseEntity<ApiResponse<SeoGeoConfigResponse>> get(
            @RequestParam(required = false) String siteKey) {
        return ResponseEntity.ok(ApiResponse.ok(seoGeoConfigService.get(siteKey)));
    }

    @Operation(summary = "SEO/GEO 설정 저장", description = "SEO/GEO 설정 JSON 저장(버전 기반 충돌 감지)")
    @PatchMapping
    @PreAuthorize("@perm.has('SEO_GEO_SETTINGS','UPDATE')")
    public ResponseEntity<ApiResponse<SeoGeoConfigResponse>> update(
            @Valid @RequestBody SeoGeoConfigUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(seoGeoConfigService.update(request, principal)));
    }
}

