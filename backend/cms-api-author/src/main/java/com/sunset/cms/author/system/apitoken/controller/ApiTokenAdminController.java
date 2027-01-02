package com.sunset.cms.author.system.apitoken.controller;

import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenApproveRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenIssueRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRejectRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRevokeRequest;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenIssuedResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenUsageResponse;
import com.sunset.cms.author.system.apitoken.service.ApiTokenAdminService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** API 신청·토큰 관리자 API. 조회와 발급·회수 권한을 분리한다. */
@Tag(name = "API Token Admin", description = "API 신청·토큰 관리 API")
@RestController
@RequestMapping("/api/admin/system/api-tokens")
@RequiredArgsConstructor
public class ApiTokenAdminController {

    private final ApiTokenAdminService apiTokenAdminService;

    @Operation(summary = "API 사용 신청 목록")
    @GetMapping("/requests")
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','READ')")
    public ResponseEntity<ApiResponse<List<ApiTokenRequestResponse>>> requests(
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.ok(apiTokenAdminService.listRequests(status)));
    }

    @Operation(summary = "신청 승인·토큰 발급",
            description = "평문 토큰은 이 응답에서만 한 번 노출된다.")
    @PostMapping("/requests/{id}/approve")
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','CREATE')")
    public ResponseEntity<ApiResponse<ApiTokenIssuedResponse>> approve(
            @PathVariable long id,
            @Valid @RequestBody(required = false) ApiTokenApproveRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                apiTokenAdminService.approveRequest(id, request, principal)));
    }

    @Operation(summary = "신청 반려")
    @PostMapping("/requests/{id}/reject")
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','UPDATE')")
    public ResponseEntity<ApiResponse<ApiTokenRequestResponse>> reject(
            @PathVariable long id,
            @Valid @RequestBody ApiTokenRejectRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                apiTokenAdminService.rejectRequest(id, request, principal)));
    }

    @Operation(summary = "토큰 목록")
    @GetMapping
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','READ')")
    public ResponseEntity<ApiResponse<List<ApiTokenResponse>>> tokens(
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.ok(apiTokenAdminService.listTokens(status)));
    }

    @Operation(summary = "토큰 직접 발급",
            description = "평문 토큰은 이 응답에서만 한 번 노출된다.")
    @PostMapping
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','CREATE')")
    public ResponseEntity<ApiResponse<ApiTokenIssuedResponse>> issue(
            @Valid @RequestBody ApiTokenIssueRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(apiTokenAdminService.issueDirect(request, principal)));
    }

    @Operation(summary = "토큰 회수")
    @PostMapping("/{id}/revoke")
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','DELETE')")
    public ResponseEntity<ApiResponse<ApiTokenResponse>> revoke(
            @PathVariable long id,
            @Valid @RequestBody(required = false) ApiTokenRevokeRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                apiTokenAdminService.revokeToken(id, request, principal)));
    }

    @Operation(summary = "토큰 사용량")
    @GetMapping("/{id}/usage")
    @PreAuthorize("@perm.has('SYSTEM_API_TOKEN','READ')")
    public ResponseEntity<ApiResponse<ApiTokenUsageResponse>> usage(
            @PathVariable long id,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(ApiResponse.ok(apiTokenAdminService.usage(id, days)));
    }
}
