package com.sunset.cms.author.site.branding.controller;

import com.sunset.cms.author.site.branding.dto.request.BrandingUpdateRequest;
import com.sunset.cms.author.site.branding.dto.response.BrandingResponse;
import com.sunset.cms.author.site.branding.service.BrandingService;
import com.sunset.cms.author.site.branding.service.BrandingService.BrandingFile;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * 브랜딩 API. 권한은 SITE_BRANDING 코드로 관리한다(기본: 전 역할 조회,
 * 최고 관리자·편집자 수정). 저장값은 공개 화면과 관리자 화면에 함께 반영된다.
 */
@Tag(name = "Branding", description = "사이트 이름·로고·파비콘·대표 색 관리 API")
@RestController
@RequestMapping("/api/admin/site/branding")
@RequiredArgsConstructor
public class BrandingController {

    private final BrandingService brandingService;

    @Operation(summary = "브랜딩 조회", description = "null 항목은 설치 환경변수·기본값이 적용 중이다.")
    @PreAuthorize("@perm.has('SITE_BRANDING','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<BrandingResponse>> get() {
        return ResponseEntity.ok(ApiResponse.ok(brandingService.get()));
    }

    @Operation(summary = "사이트 이름·대표 색 저장", description = "빈 값으로 저장하면 기본값으로 되돌아간다.")
    @PreAuthorize("@perm.has('SITE_BRANDING','UPDATE')")
    @PutMapping
    public ResponseEntity<ApiResponse<BrandingResponse>> update(
            @Valid @RequestBody BrandingUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                brandingService.updateText(request, principal.userId())));
    }

    @Operation(summary = "로고 업로드", description = "PNG·JPEG·GIF·WebP, 최대 1MB, 가로·세로 2048px 이하.")
    @PreAuthorize("@perm.has('SITE_BRANDING','UPDATE')")
    @PostMapping("/logo")
    public ResponseEntity<ApiResponse<BrandingResponse>> uploadLogo(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                brandingService.uploadLogo(file, principal.userId())));
    }

    @Operation(summary = "로고 삭제", description = "기본 마크로 되돌아간다.")
    @PreAuthorize("@perm.has('SITE_BRANDING','UPDATE')")
    @DeleteMapping("/logo")
    public ResponseEntity<ApiResponse<BrandingResponse>> deleteLogo(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(brandingService.deleteLogo(principal.userId())));
    }

    @Operation(summary = "파비콘 업로드", description = "PNG·JPEG·GIF·WebP·ICO, 최대 256KB, 가로·세로 512px 이하.")
    @PreAuthorize("@perm.has('SITE_BRANDING','UPDATE')")
    @PostMapping("/favicon")
    public ResponseEntity<ApiResponse<BrandingResponse>> uploadFavicon(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                brandingService.uploadFavicon(file, principal.userId())));
    }

    @Operation(summary = "파비콘 삭제", description = "기본 아이콘으로 되돌아간다.")
    @PreAuthorize("@perm.has('SITE_BRANDING','UPDATE')")
    @DeleteMapping("/favicon")
    public ResponseEntity<ApiResponse<BrandingResponse>> deleteFavicon(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(brandingService.deleteFavicon(principal.userId())));
    }

    @Operation(summary = "로고 미리보기", description = "관리자 화면 미리보기용. 로그인한 사용자만 조회한다.")
    @PreAuthorize("isAuthenticated()")
    @GetMapping("/logo")
    public ResponseEntity<byte[]> logo() {
        return fileResponse(brandingService.logoFile());
    }

    @Operation(summary = "파비콘 미리보기", description = "관리자 화면 미리보기용. 로그인한 사용자만 조회한다.")
    @PreAuthorize("isAuthenticated()")
    @GetMapping("/favicon")
    public ResponseEntity<byte[]> favicon() {
        return fileResponse(brandingService.faviconFile());
    }

    private ResponseEntity<byte[]> fileResponse(BrandingFile file) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .cacheControl(CacheControl.noCache())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(file.bytes());
    }
}
