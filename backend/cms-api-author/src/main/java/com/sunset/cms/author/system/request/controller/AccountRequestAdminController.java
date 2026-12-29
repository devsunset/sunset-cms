package com.sunset.cms.author.system.request.controller;

import com.sunset.cms.author.system.request.dto.params.AccountRequestListParams;
import com.sunset.cms.author.system.request.dto.request.AccountRequestApproveRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestRejectRequest;
import com.sunset.cms.author.system.request.dto.response.AccountRequestDetailResponse;
import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemResponse;
import com.sunset.cms.author.system.request.service.AccountRequestService;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * AccountRequestAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Admin account requests", description = "계정 신청 검토")
@RestController
@RequestMapping("/api/admin/system/requests")
@Validated
public class AccountRequestAdminController {

    private final AccountRequestService accountRequestService;

    public AccountRequestAdminController(AccountRequestService accountRequestService) {
        this.accountRequestService = accountRequestService;
    }

    @Operation(summary = "역할 선택 목록", description = "승인 시 역할 드롭다운 (ACCOUNT_REQUEST·READ)")
    @GetMapping("/meta/roles")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','READ')")
    public ResponseEntity<ApiResponse<List<AdminUserRoleOptionResponse>>> roleOptions() {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.listAccountRequestMetaRoles()));
    }

    @Operation(summary = "부서 선택 목록", description = "승인 시 부서 드롭다운 (ACCOUNT_REQUEST·READ)")
    @GetMapping("/meta/departments")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','READ')")
    public ResponseEntity<ApiResponse<List<AdminDepartmentOptionResponse>>> departmentOptions() {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.listAccountRequestMetaDepartments()));
    }

    @Operation(summary = "계정 신청 목록", description = "ACCOUNT_REQUEST·READ")
    @GetMapping
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','READ')")
    public ResponseEntity<ApiResponse<SearchResult<AccountRequestListItemResponse>>> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String requestedUserid,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime createdFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime createdTo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        accountRequestService.list(
                                new AccountRequestListParams(
                                        status,
                                        requestedUserid,
                                        username,
                                        email,
                                        phone,
                                        createdFrom,
                                        createdTo,
                                        page,
                                        size))));
    }

    @Operation(summary = "계정 신청 상세", description = "ACCOUNT_REQUEST·READ")
    @GetMapping("/{id:\\d+}")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','READ')")
    public ResponseEntity<ApiResponse<AccountRequestDetailResponse>> getById(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(accountRequestService.getById(id)));
    }

    @Operation(summary = "승인", description = "cms_user 생성(임시 비밀번호 정책). ACCOUNT_REQUEST·UPDATE")
    @PostMapping("/{id:\\d+}/approve")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> approve(
            @PathVariable long id,
            @RequestBody(required = false) AccountRequestApproveRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        accountRequestService.approve(id, body, principal);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @Operation(summary = "거절", description = "ACCOUNT_REQUEST·UPDATE")
    @PostMapping("/{id:\\d+}/reject")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> reject(
            @PathVariable long id,
            @Valid @RequestBody(required = false) AccountRequestRejectRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        accountRequestService.reject(id, body, principal);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }
}
