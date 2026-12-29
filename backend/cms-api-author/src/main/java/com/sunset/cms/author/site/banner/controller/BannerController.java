package com.sunset.cms.author.site.banner.controller;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banner.dto.request.BannerListRequest;
import com.sunset.cms.author.site.banner.dto.response.BannerResponse;
import com.sunset.cms.author.site.banner.dto.response.BannerStatsResponse;
import com.sunset.cms.author.site.banner.service.BannerService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * BannerController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/banners")
@Tag(name = "Banners", description = "배너 관리 API")
public class BannerController {
    private final BannerService bannerService;

    @Operation(summary = "배너 목록 조회", description = "조건으로 배너 목록을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_BANNER','READ')")
    public ResponseEntity<ApiResponse<List<BannerResponse>>> list(
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String placementCode,
            @RequestParam(required = false) String imageUrl,
            @RequestParam(required = false) String bodyHtml,
            @RequestParam(required = false) String linkUrl,
            @RequestParam(required = false) String targetWindow,
            @RequestParam(required = false) Integer sortOrder,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(
                bannerService.list(new BannerListRequest(
                        title, placementCode, imageUrl, bodyHtml, linkUrl, targetWindow, sortOrder, active,
                        sortBy, sortDir))));
    }

    @Operation(summary = "배너 성과 조회", description = "배너별 노출·클릭·CTR 집계. A/B 그룹·변형 비교에 쓴다.")
    @GetMapping("/stats")
    @PreAuthorize("@perm.has('SITE_BANNER','READ')")
    public ResponseEntity<ApiResponse<List<BannerStatsResponse>>> stats() {
        return ResponseEntity.ok(ApiResponse.ok(bannerService.stats()));
    }

    @Operation(summary = "배너 상세 조회", description = "배너 ID로 상세 정보를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_BANNER','READ')")
    public ResponseEntity<ApiResponse<BannerResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(bannerService.get(id)));
    }

    @Operation(summary = "배너 생성", description = "새 배너를 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_BANNER','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> create(
            @Valid @RequestBody BannerUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(bannerService.create(body, authentication)));
    }

    @Operation(summary = "배너 수정", description = "기존 배너를 수정한다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_BANNER','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable @Positive long id, @Valid @RequestBody BannerUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(bannerService.update(id, body, authentication)));
    }

    @Operation(summary = "배너 삭제", description = "배너를 삭제한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_BANNER','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(bannerService.delete(id)));
    }
}
