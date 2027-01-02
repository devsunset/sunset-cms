package com.sunset.cms.author.system.setting.controller;

import com.sunset.cms.author.system.setting.dto.request.SiteFeatureUpdateRequest;
import com.sunset.cms.author.system.setting.dto.response.SiteFeatureSettingResponse;
import com.sunset.cms.author.system.setting.service.SiteSettingService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 사이트 설정 토글 API. 권한은 SYSTEM_SITE_SETTING 코드로 관리하며 기본은
 * 최고 관리자만 부여되고, 권한 부여 메뉴에서 역할별로 위임할 수 있다.
 */
@Tag(name = "Site Settings", description = "공개 기능 on/off 토글 API")
@RestController
@Validated
@RequestMapping("/api/system/site-settings")
@RequiredArgsConstructor
public class SiteSettingController {

    private final SiteSettingService siteSettingService;

    @Operation(summary = "기능 토글 목록", description = "토글 가능한 전체 기능과 현재 켜짐/꺼짐 상태.")
    @PreAuthorize("@perm.has('SYSTEM_SITE_SETTING','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<List<SiteFeatureSettingResponse>>> list() {
        return ResponseEntity.ok(ApiResponse.ok(siteSettingService.list()));
    }

    @Operation(summary = "기능 토글 변경", description = "끄면 공개 API와 화면 진입점이 실제로 막힌다(최대 5초 내 반영).")
    @PreAuthorize("@perm.has('SYSTEM_SITE_SETTING','UPDATE')")
    @PutMapping("/{featureCode}")
    public ResponseEntity<ApiResponse<SiteFeatureSettingResponse>> update(
            @PathVariable @Size(max = 40) String featureCode,
            @Valid @RequestBody SiteFeatureUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                siteSettingService.update(featureCode, request.enabled(), principal.userId())));
    }
}
