package com.sunset.cms.author.system.request.controller;

import com.sunset.cms.author.system.request.dto.request.PublicAccountRequestCreateRequest;
import com.sunset.cms.author.system.request.dto.response.PublicAccountRequestCreateResponse;
import com.sunset.cms.author.system.request.dto.response.PublicTenantGroupOptionResponse;
import com.sunset.cms.author.system.request.service.AccountRequestService;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * PublicAccountRequestController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Public account request", description = "비로그인 계정 신청")
@RestController
@RequestMapping("/api/public/account-requests")
@Validated
@RequiredArgsConstructor
public class PublicAccountRequestController {

    private final AccountRequestService accountRequestService;

    @Operation(summary = "역할 목록(최고관리자 제외)", description = "계정 신청 폼용. 인증 불필요.")
    @GetMapping("/meta/roles")
    public ResponseEntity<ApiResponse<List<AdminUserRoleOptionResponse>>> roleOptions() {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.listPublicRequestRoleOptions()));
    }

    @Operation(summary = "부서 목록", description = "계정 신청 폼용. 인증 불필요.")
    @GetMapping("/meta/departments")
    public ResponseEntity<ApiResponse<List<AdminDepartmentOptionResponse>>> departmentOptions() {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.listPublicRequestDepartmentOptions()));
    }

    @Operation(summary = "테넌트 그룹 목록", description = "계정 신청 폼용. 인증 불필요.")
    @GetMapping("/meta/tenant-groups")
    public ResponseEntity<ApiResponse<List<PublicTenantGroupOptionResponse>>> tenantGroups() {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.listPublicTenantGroupOptions()));
    }

    @Operation(summary = "계정 신청", description = "인증 없이 접수. 관리자 인박스 알림 발송.")
    @PostMapping
    public ResponseEntity<ApiResponse<PublicAccountRequestCreateResponse>> submit(
            @Valid @RequestBody PublicAccountRequestCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.submit(body)));
    }
}
