package com.sunset.cms.publish.site.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.site.dto.request.ConsentRecordRequest;
import com.sunset.cms.publish.site.dto.response.PublicPrivacyPolicyResponse;
import com.sunset.cms.publish.site.dto.response.PublicSiteConfigResponse;
import com.sunset.cms.publish.site.service.PublicSiteConfigService;
import com.sunset.cms.publish.site.service.PublicSiteConfigService.BrandingFile;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 공개 사이트 설정 API: 브랜딩·기능 토글·동의 배너 정보, 브랜딩 파일,
 * 처리방침, 동의 기록. 인증 없이 호출할 수 있으며 동의 기록은 공개 쓰기
 * rate limit 대상이다.
 */
@Tag(name = "Publish Site Config", description = "브랜딩·기능 토글·동의 공개 API")
@RestController
@RequestMapping("/api/site")
@Validated
@RequiredArgsConstructor
public class PublicSiteConfigController {

    private static final String ANONYMOUS_OR_ROLE =
            "isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')";

    private final PublicSiteConfigService publicSiteConfigService;

    @Operation(summary = "공개 사이트 설정 조회",
            description = "브랜딩, 기능 토글 상태, 동의 배너 정보를 한 번에 반환한다.")
    @PreAuthorize(ANONYMOUS_OR_ROLE)
    @GetMapping("/config")
    public ResponseEntity<ApiResponse<PublicSiteConfigResponse>> config() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .body(ApiResponse.ok(publicSiteConfigService.config()));
    }

    @Operation(summary = "로고 조회", description = "관리자가 등록한 로고 파일. 없으면 404.")
    @PreAuthorize(ANONYMOUS_OR_ROLE)
    @GetMapping("/branding/logo")
    public ResponseEntity<byte[]> logo() {
        return fileResponse(publicSiteConfigService.logoFile());
    }

    @Operation(summary = "파비콘 조회", description = "관리자가 등록한 파비콘 파일. 없으면 404.")
    @PreAuthorize(ANONYMOUS_OR_ROLE)
    @GetMapping("/branding/favicon")
    public ResponseEntity<byte[]> favicon() {
        return fileResponse(publicSiteConfigService.faviconFile());
    }

    @Operation(summary = "개인정보 처리방침 조회", description = "공개 상태인 처리방침만 반환한다.")
    @PreAuthorize(ANONYMOUS_OR_ROLE)
    @GetMapping("/privacy-policy")
    public ResponseEntity<ApiResponse<PublicPrivacyPolicyResponse>> privacyPolicy() {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteConfigService.privacyPolicy()));
    }

    @Operation(summary = "동의 기록",
            description = "동의(GRANT)·거부(DENY)·철회(WITHDRAW)를 기록한다. 방문자 키와 IP는 해시만 저장된다.")
    @PreAuthorize(ANONYMOUS_OR_ROLE)
    @PostMapping("/consent")
    public ResponseEntity<ApiResponse<Boolean>> recordConsent(
            @Valid @RequestBody ConsentRecordRequest request, HttpServletRequest httpRequest) {
        return ResponseEntity.ok(ApiResponse.ok(publicSiteConfigService.recordConsent(
                request, clientIp(httpRequest), httpRequest.getHeader("User-Agent"))));
    }

    private ResponseEntity<byte[]> fileResponse(BrandingFile file) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .cacheControl(CacheControl.maxAge(java.time.Duration.ofHours(1)).cachePublic())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(file.bytes());
    }

    /** 프록시 뒤에서는 X-Forwarded-For 첫 주소를 쓴다(해시로만 저장되는 통계용). */
    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
