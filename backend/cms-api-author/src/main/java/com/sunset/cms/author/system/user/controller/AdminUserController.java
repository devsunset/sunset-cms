package com.sunset.cms.author.system.user.controller;

import com.sunset.cms.author.system.user.dto.params.AdminUserListParams;
import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserPatchRequest;
import com.sunset.cms.author.system.user.dto.request.AdminUserPreferenceRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserPreferenceResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.auth.service.AdminPasswordResetService;
import com.sunset.cms.author.system.user.service.AdminUserDeleteService;
import com.sunset.cms.author.system.user.service.AdminUserPreferenceService;
import com.sunset.cms.author.system.user.service.AdminUserService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * AdminUserController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Admin users", description = "사용자 관리 목록 (USER_ADMIN)")
@RestController
@RequestMapping("/api/admin/system/users")
@Validated
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService adminUserService;
    private final AdminUserDeleteService adminUserDeleteService;
    private final AdminUserPreferenceService adminUserPreferenceService;
    private final AdminPasswordResetService adminPasswordResetService;

    @Operation(summary = "역할 선택 목록", description = "사용자 편집 시 역할 드롭다운 (USER_ADMIN·READ)")
    @GetMapping("/meta/roles")
    @PreAuthorize("@perm.has('USER_ADMIN','READ')")
    public ResponseEntity<ApiResponse<List<AdminUserRoleOptionResponse>>> roleOptions() {
        return ResponseEntity.ok(ApiResponse.ok(adminUserService.listRoleOptions()));
    }

    // 본인 프로필 편집에서도 부서 드롭다운이 필요하므로 인증 사용자에게 연다(부서명 목록만).
    @Operation(summary = "부서 선택 목록", description = "사용자 등록/편집·본인 프로필 부서 드롭다운 (인증 사용자)")
    @GetMapping("/meta/departments")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<AdminDepartmentOptionResponse>>> departmentOptions() {
        return ResponseEntity.ok(ApiResponse.ok(adminUserService.listDepartmentOptions()));
    }

    @Operation(summary = "본인 개인 설정 조회", description = "관리자 스킨(light/dark/sunset). 인증 사용자 본인만")
    @GetMapping("/me/preferences")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AdminUserPreferenceResponse>> myPreferences(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(adminUserPreferenceService.getMyPreferences(principal)));
    }

    @Operation(summary = "본인 개인 설정 저장", description = "관리자 스킨을 본인 계정에 저장. 재로그인해도 유지")
    @PutMapping("/me/preferences")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AdminUserPreferenceResponse>> updateMyPreferences(
            @Valid @RequestBody AdminUserPreferenceRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(
                ApiResponse.ok(adminUserPreferenceService.updateMyPreferences(body, principal)));
    }

    @Operation(
            summary = "사용자 등록",
            description = "cms_user 신규 행 추가 (USER_ADMIN·CREATE). 이메일이 있으면 임시 랜덤 비밀번호 발급·"
                    + "최초 로그인 시 비밀번호 변경 강제, 메일은 미연동 시 로그 스텁만. 이메일 없으면 비밀번호 필수(관리자 직접 지정).")
    @PostMapping
    @PreAuthorize("@perm.has('USER_ADMIN','CREATE')")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> create(
            @Valid @RequestBody AdminUserCreateRequest body, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(adminUserService.create(body, principal)));
    }

    @Operation(summary = "사용자 상세", description = "본인·최고 관리자 또는 USER_ADMIN·READ 보유자만 조회 가능")
    @GetMapping("/{userId}")
    @PreAuthorize("@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','READ')")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> getByUserId(@PathVariable String userId) {
        return ResponseEntity.ok(ApiResponse.ok(adminUserService.getByUserId(userId)));
    }

    @Operation(
            summary = "비밀번호 초기화(임시 발급)",
            description = "랜덤 임시 비밀번호로 갱신 후 변경 강제 플래그를 켜고 기존 세션을 무효화합니다. 메일 연동 전에는 로그 스텁만.")
    @PostMapping("/{userId}/password-reset")
    @PreAuthorize("@perm.has('USER_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @PathVariable String userId, @AuthenticationPrincipal UserPrincipal principal) {
        adminPasswordResetService.resetPasswordForUser(userId, principal);
        return ResponseEntity.ok(
                ApiResponse.ok(
                        null,
                        "임시 비밀번호가 발급되었습니다. 메일이 연동된 경우 대상 사용자 이메일로 발송됩니다. "
                                + "평문 로그 모드가 켜진 경우 담당자 인박스에도 안내됩니다."));
    }

    @Operation(summary = "사용자 정보 수정", description = "본인은 프로필 필드만, USER_ADMIN·UPDATE 보유자는 역할·계정 상태 등 포함(최고 관리자 계정·역할 부여는 최고 관리자만)")
    @PatchMapping("/{userId}")
    @PreAuthorize("@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> patch(
            @PathVariable String userId,
            @Valid @RequestBody AdminUserPatchRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(adminUserService.patch(userId, body, principal)));
    }

    @Operation(
            summary = "사용자 삭제(탈퇴 처리)",
            description = "참조 이력을 보존하기 위해 계정 상태를 WITHDRAWN으로 바꾸고 유효기간을 종료한다. 본인·마지막 활성 최고 관리자는 삭제 불가.")
    @DeleteMapping("/{userId}")
    @PreAuthorize("@perm.has('USER_ADMIN','DELETE')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable String userId, @AuthenticationPrincipal UserPrincipal principal) {
        adminUserDeleteService.delete(userId, principal);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "사용자 목록", description = "cms_user 기준 페이징·필터 조회 (USER_ADMIN·READ)")
    @GetMapping
    @PreAuthorize("@perm.has('USER_ADMIN','READ')")
    public ResponseEntity<ApiResponse<SearchResult<AdminUserListItemResponse>>> list(
            @RequestParam(required = false) String userIdExact,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String accountStatus,
            @RequestParam(required = false) String roleName,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime createdFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime createdTo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime lastLoginFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime lastLoginTo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime validPeriodFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime validPeriodTo,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        adminUserService.search(
                                new AdminUserListParams(
                                        userIdExact,
                                        userId,
                                        email,
                                        accountStatus,
                                        roleName,
                                        username,
                                        departmentId,
                                        phone,
                                        createdFrom,
                                        createdTo,
                                        lastLoginFrom,
                                        lastLoginTo,
                                        validPeriodFrom,
                                        validPeriodTo,
                                        sortBy,
                                        sortDir,
                                        page,
                                        size))));
    }
}
