package com.sunset.cms.publish.site.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.site.dto.response.PublicBannerResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupResponse;
import com.sunset.cms.publish.site.service.PublicSiteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * PublicSiteController 클래스.
 *
 * 배너·팝업 공개 조회 API. 활성 + 노출 기간 내 항목만 반환하며,
 * 기존 publish 공개 조회와 동일하게 인증 없이 호출 가능하다
 * (SecurityConfig의 allow-public-content-read 규칙 적용).
 */
@Tag(name = "Publish Site", description = "배너·팝업 공개 조회 API (View 전용)")
@RestController
@RequestMapping("/api/site")
@Validated
@RequiredArgsConstructor
public class PublicSiteController {

    private final PublicSiteService publicSiteService;

    @Operation(
            summary = "공개 배너 조회",
            description = "활성 + 노출 기간 내 배너를 placement·sortOrder 순으로 반환. placement 생략 시 전체. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/banners")
    public ResponseEntity<ApiResponse<List<PublicBannerResponse>>> findBanners(
            @RequestParam(required = false) @Size(max = 80) String placement) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteService.findActiveBanners(placement)));
    }

    @Operation(
            summary = "공개 팝업 조회",
            description = "활성 + 노출 기간 내 팝업을 channel(WEB/MOBILE, ALL 포함)·path 접두로 걸러 priority 순 반환. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/popups")
    public ResponseEntity<ApiResponse<List<PublicPopupResponse>>> findPopups(
            @RequestParam(defaultValue = "WEB") @Size(max = 20) String channel,
            @RequestParam(defaultValue = "/") @Size(max = 500) String path) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteService.findActivePopups(channel, path)));
    }
}
