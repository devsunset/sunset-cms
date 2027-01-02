package com.sunset.cms.author.site.consent.controller;

import com.sunset.cms.author.site.consent.dto.request.PrivacyPolicyUpdateRequest;
import com.sunset.cms.author.site.consent.dto.response.ConsentRecordPageResponse;
import com.sunset.cms.author.site.consent.dto.response.ConsentStatsResponse;
import com.sunset.cms.author.site.consent.dto.response.PrivacyPolicyResponse;
import com.sunset.cms.author.site.consent.service.ConsentAdminService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 동의·개인정보 관리자 API. 권한은 SITE_CONSENT 코드로 관리한다
 * (기본: 최고 관리자·편집자 조회/수정).
 */
@Tag(name = "Consent", description = "개인정보 처리방침·동의 기록 관리 API")
@RestController
@Validated
@RequestMapping("/api/admin/site/consent")
@RequiredArgsConstructor
public class ConsentAdminController {

    private final ConsentAdminService consentAdminService;

    @Operation(summary = "처리방침 조회", description = "현재 버전·본문·배너 문구·공개 여부.")
    @PreAuthorize("@perm.has('SITE_CONSENT','READ')")
    @GetMapping("/policy")
    public ResponseEntity<ApiResponse<PrivacyPolicyResponse>> policy() {
        return ResponseEntity.ok(ApiResponse.ok(consentAdminService.policy()));
    }

    @Operation(summary = "처리방침 저장",
            description = "저장하면 버전이 올라가 방문자에게 동의 배너가 다시 표시된다.")
    @PreAuthorize("@perm.has('SITE_CONSENT','UPDATE')")
    @PutMapping("/policy")
    public ResponseEntity<ApiResponse<PrivacyPolicyResponse>> updatePolicy(
            @Valid @RequestBody PrivacyPolicyUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                consentAdminService.updatePolicy(request, principal.userId())));
    }

    @Operation(summary = "동의 기록 조회", description = "동의/거부/철회 기록 최신순. action으로 거를 수 있다.")
    @PreAuthorize("@perm.has('SITE_CONSENT','READ')")
    @GetMapping("/records")
    public ResponseEntity<ApiResponse<ConsentRecordPageResponse>> records(
            @RequestParam(required = false) @Size(max = 16) String action,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return ResponseEntity.ok(ApiResponse.ok(consentAdminService.records(action, page, size)));
    }

    @Operation(summary = "동의 집계", description = "동의·거부·철회 건수와 동의율.")
    @PreAuthorize("@perm.has('SITE_CONSENT','READ')")
    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<ConsentStatsResponse>> stats() {
        return ResponseEntity.ok(ApiResponse.ok(consentAdminService.stats()));
    }
}
