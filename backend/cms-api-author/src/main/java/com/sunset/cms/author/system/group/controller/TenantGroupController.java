package com.sunset.cms.author.system.group.controller;

import com.sunset.cms.author.system.group.dto.request.TenantGroupCreateRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupMemberAddRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupMemberDefaultRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPermissionsRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupReorderRequest;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberChangeResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionsResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupCandidateResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupResponse;
import com.sunset.cms.author.system.group.service.TenantGroupService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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

/**
 * TenantGroupController 클래스.
 *
 * 그룹(테넌트) 관리 API 진입점이다. 공통 코드 {@code TENANT_GROUP} 항목과
 * 자산 저장소 그룹 {@code ASSET_TENANT_GROUP} 동일 코드 항목을 서비스가
 * 한 쌍으로 동기화하므로, 화면은 이 API만으로 그룹을 완결되게 관리한다.
 * 구성원 추가·제거는 GROUP_COMPANY UPDATE, 그룹 추가 권한 설정은
 * GROUP_COMPANY UPDATE와 RBAC_ADMIN UPDATE를 함께 요구한다(권한 상승 방지).
 */
@Tag(name = "Tenant group admin", description = "그룹(테넌트) 관리 API")
@RestController
@RequestMapping("/api/admin/system/groups")
@RequiredArgsConstructor
public class TenantGroupController {

    private final TenantGroupService service;

    @Operation(summary = "그룹 목록(검색·정렬·페이지네이션, 소속 사용자·자산 수 포함)")
    @GetMapping
    @PreAuthorize("@perm.has('GROUP_COMPANY','READ')")
    public ResponseEntity<ApiResponse<SearchResult<TenantGroupResponse>>> list(
            @RequestParam(required = false) Boolean enabled,
            @RequestParam(required = false) String searchText,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.search(enabled, searchText, sortBy, sortDir, page, size)));
    }

    @Operation(summary = "그룹 단건")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('GROUP_COMPANY','READ')")
    public ResponseEntity<ApiResponse<TenantGroupResponse>> get(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(service.get(id)));
    }

    @Operation(summary = "그룹 등록(자산 저장소 그룹 동일 코드 항목 동시 생성)")
    @PostMapping
    @PreAuthorize("@perm.has('GROUP_COMPANY','CREATE')")
    public ResponseEntity<ApiResponse<TenantGroupResponse>> create(@Valid @RequestBody TenantGroupCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.create(body)));
    }

    @Operation(summary = "그룹 수정(코드는 변경 불가, 자산 저장소 그룹 동기화)")
    @PatchMapping("/{id}")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<TenantGroupResponse>> patch(
            @PathVariable long id,
            @Valid @RequestBody TenantGroupPatchRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(service.patch(id, body, principal)));
    }

    @Operation(summary = "그룹 삭제(소속 사용자·자산·하위 코드·승인 대기 신청이 있으면 거부)")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('GROUP_COMPANY','DELETE')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "그룹 정렬 순서 일괄 반영")
    @PostMapping("/reorder")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> reorder(@Valid @RequestBody TenantGroupReorderRequest body) {
        service.reorder(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "그룹 소속 사용자 목록(검색·페이지네이션)")
    @GetMapping("/{id}/members")
    @PreAuthorize("@perm.has('GROUP_COMPANY','READ')")
    public ResponseEntity<ApiResponse<SearchResult<TenantGroupMemberResponse>>> members(
            @PathVariable long id,
            @RequestParam(required = false) String searchText,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.members(id, searchText, page, size)));
    }

    @Operation(summary = "구성원 추가 후보(미소속 사용자 검색·페이지네이션)")
    @GetMapping("/{id}/member-candidates")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<SearchResult<TenantGroupCandidateResponse>>> memberCandidates(
            @PathVariable long id,
            @RequestParam(required = false) String searchText,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.candidates(id, searchText, page, size)));
    }

    @Operation(summary = "구성원 일괄 추가(기본 그룹 지정 옵션, 이미 소속이면 건너뜀)")
    @PostMapping("/{id}/members")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<TenantGroupMemberChangeResponse>> addMembers(
            @PathVariable long id,
            @Valid @RequestBody TenantGroupMemberAddRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(service.addMembers(id, body, principal)));
    }

    @Operation(summary = "구성원 제거(기본 그룹이면 남은 소속 중 첫 그룹 승격)")
    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<TenantGroupMemberChangeResponse>> removeMember(
            @PathVariable long id,
            @PathVariable String userId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(service.removeMember(id, userId, principal)));
    }

    @Operation(summary = "구성원의 기본 그룹을 이 그룹으로 지정")
    @PatchMapping("/{id}/members/{userId}")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE')")
    public ResponseEntity<ApiResponse<TenantGroupMemberChangeResponse>> setDefaultMember(
            @PathVariable long id,
            @PathVariable String userId,
            @Valid @RequestBody TenantGroupMemberDefaultRequest body,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (!Boolean.TRUE.equals(body.makeDefault())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "기본 그룹 해제는 지원하지 않습니다. 다른 그룹을 기본으로 지정하거나 이 그룹에서 제거하세요.");
        }
        return ResponseEntity.ok(ApiResponse.ok(service.setDefaultMember(id, userId, principal)));
    }

    @Operation(summary = "그룹 추가 권한과 부여 가능 카탈로그 조회")
    @GetMapping("/{id}/permissions")
    @PreAuthorize("@perm.has('GROUP_COMPANY','READ')")
    public ResponseEntity<ApiResponse<TenantGroupPermissionsResponse>> permissions(
            @PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(service.permissions(id)));
    }

    @Operation(summary = "그룹 추가 권한 전체 교체(빈 목록이면 전체 해제)")
    @PutMapping("/{id}/permissions")
    @PreAuthorize("@perm.has('GROUP_COMPANY','UPDATE') and @perm.has('RBAC_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<TenantGroupPermissionsResponse>> replacePermissions(
            @PathVariable long id, @Valid @RequestBody TenantGroupPermissionsRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.replacePermissions(id, body)));
    }
}
