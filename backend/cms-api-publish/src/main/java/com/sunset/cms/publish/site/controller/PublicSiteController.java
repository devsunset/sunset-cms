package com.sunset.cms.publish.site.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.site.dto.request.BannerEventRequest;
import com.sunset.cms.publish.site.dto.response.PublicBannerResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupResponse;
import com.sunset.cms.publish.site.service.PublicSiteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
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
            description = "활성 + 노출 기간 내 배너를 placement·sortOrder 순으로 반환. placement 생략 시 전체, "
                    + "locale 지정 시 해당 언어와 언어 미지정 배너만 반환. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/banners")
    public ResponseEntity<ApiResponse<List<PublicBannerResponse>>> getBanners(
            @RequestParam(required = false) @Size(max = 80) String placement,
            @RequestParam(required = false) @Size(max = 10) String locale) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteService.findActiveBanners(placement, locale)));
    }

    @Operation(
            summary = "배너 노출·클릭 기록",
            description = "A/B 테스트 성과 집계용 노출(IMPRESSION)·클릭(CLICK) 기록. 활성 배너만 기록되며 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @PostMapping("/banners/{id}/events")
    public ResponseEntity<ApiResponse<Boolean>> recordBannerEvent(
            @PathVariable @Positive long id, @Valid @RequestBody BannerEventRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteService.recordBannerEvent(id, request)));
    }

    @Operation(
            summary = "공개 팝업 조회",
            description = "활성 + 노출 기간 내 팝업을 channel(WEB/MOBILE, ALL 포함)·path 접두로 걸러 priority 순 반환. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/popups")
    public ResponseEntity<ApiResponse<List<PublicPopupResponse>>> getPopups(
            @RequestParam(defaultValue = "WEB") @Size(max = 20) String channel,
            @RequestParam(defaultValue = "/") @Size(max = 500) String path) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteService.findActivePopups(channel, path)));
    }
}
