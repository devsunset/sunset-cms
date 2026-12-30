package com.sunset.cms.author.system.code.controller;

import com.sunset.cms.author.system.code.dto.request.CommonCodeGroupCreateRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeGroupPatchRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeIdReorderRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemCreateRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemPatchRequest;
import com.sunset.cms.author.system.code.dto.response.CommonCodeGroupResponse;
import com.sunset.cms.author.system.code.dto.response.CommonCodeItemResponse;
import com.sunset.cms.author.system.code.dto.response.CommonCodeTreeResponse;
import com.sunset.cms.author.system.code.service.CommonCodeDeleteService;
import com.sunset.cms.author.system.code.service.CommonCodeService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * CommonCodeController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Common code admin", description = "공통코드(그룹/코드) 관리 API")
@RestController
@RequestMapping("/api/admin/system/code")
@RequiredArgsConstructor
public class CommonCodeController {

    private final CommonCodeService service;
    private final CommonCodeDeleteService deleteService;

    @Operation(summary = "공통코드 그룹 목록")
    @GetMapping("/groups")
    @PreAuthorize("@perm.has('COMMON_CODE','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<CommonCodeGroupResponse>>> listGroups(
            @RequestParam(required = false) Boolean enabled,
            @RequestParam(required = false) String searchText,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.searchGroups(enabled, searchText, page, size)));
    }

    @Operation(summary = "공통코드 그룹 단건")
    @GetMapping("/groups/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','READ')")
    public ResponseEntity<ApiResponse<CommonCodeGroupResponse>> getGroup(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(service.getGroup(id)));
    }

    // 사용자 편집 화면의 그룹(테넌트) 드롭다운 소비자 때문에 USER_ADMIN:READ도 허용한다
    // (자산 분류 조회의 ASSET_LIST OR 조건과 같은 패턴). 시스템 전용 행은 서비스가 숨긴다.
    @Operation(summary = "공통코드 그룹 단건(groupKey)")
    @GetMapping("/groups/by-key/{groupKey}")
    @PreAuthorize("@perm.has('COMMON_CODE','READ') or @perm.has('USER_ADMIN','READ')")
    public ResponseEntity<ApiResponse<CommonCodeGroupResponse>> getGroupByKey(@PathVariable String groupKey) {
        return ResponseEntity.ok(ApiResponse.ok(service.getGroupByKey(groupKey)));
    }

    @Operation(summary = "공통코드 그룹 생성")
    @PostMapping("/groups")
    @PreAuthorize("@perm.has('COMMON_CODE','CREATE')")
    public ResponseEntity<ApiResponse<CommonCodeGroupResponse>> createGroup(@Valid @RequestBody CommonCodeGroupCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.createGroup(body)));
    }

    @Operation(summary = "공통코드 그룹 수정")
    @PatchMapping("/groups/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','UPDATE')")
    public ResponseEntity<ApiResponse<CommonCodeGroupResponse>> updateGroup(@PathVariable long id, @Valid @RequestBody CommonCodeGroupPatchRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.patchGroup(id, body)));
    }

    @Operation(summary = "공통코드 그룹 삭제", description = "코드가 남아 있거나 시스템 전용인 그룹은 삭제할 수 없다.")
    @DeleteMapping("/groups/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteGroup(@PathVariable long id) {
        deleteService.deleteGroup(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "공통코드 그룹 정렬 순서 일괄 반영")
    @PostMapping("/groups/reorder")
    @PreAuthorize("@perm.has('COMMON_CODE','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> reorderGroups(@Valid @RequestBody CommonCodeIdReorderRequest body) {
        service.reorderGroups(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "공통코드 children 조회(parentId 기준)")
    @GetMapping("/groups/{groupId}/items")
    @PreAuthorize("@perm.has('COMMON_CODE','READ') or @perm.has('USER_ADMIN','READ')")
    public ResponseEntity<ApiResponse<List<CommonCodeItemResponse>>> listChildren(
            @PathVariable long groupId,
            @RequestParam(required = false) Long parentId,
            @RequestParam(required = false) Boolean enabled
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listChildren(groupId, parentId, enabled)));
    }

    @Operation(summary = "공통코드 단건")
    @GetMapping("/items/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','READ')")
    public ResponseEntity<ApiResponse<CommonCodeItemResponse>> getItem(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(service.getItem(id)));
    }

    @Operation(summary = "공통코드 생성")
    @PostMapping("/items")
    @PreAuthorize("@perm.has('COMMON_CODE','CREATE')")
    public ResponseEntity<ApiResponse<CommonCodeItemResponse>> createItem(@Valid @RequestBody CommonCodeItemCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.createItem(body)));
    }

    @Operation(summary = "공통코드 수정")
    @PatchMapping("/items/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','UPDATE')")
    public ResponseEntity<ApiResponse<CommonCodeItemResponse>> updateItem(@PathVariable long id, @Valid @RequestBody CommonCodeItemPatchRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.patchItem(id, body)));
    }

    @Operation(summary = "공통코드 삭제", description = "하위 코드가 있거나 사용 중이거나 시스템 전용인 코드는 삭제할 수 없다.")
    @DeleteMapping("/items/{id}")
    @PreAuthorize("@perm.has('COMMON_CODE','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteItem(@PathVariable long id) {
        deleteService.deleteItem(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "공통코드 정렬 순서 일괄 반영(동일 parent 레벨)")
    @PostMapping("/groups/{groupId}/items/reorder")
    @PreAuthorize("@perm.has('COMMON_CODE','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> reorderItems(
            @PathVariable long groupId,
            @RequestParam(required = false) Long parentId,
            @Valid @RequestBody CommonCodeIdReorderRequest body
    ) {
        service.reorderItems(groupId, parentId, body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "공통코드 트리 조회(관리 UI용)")
    @GetMapping("/groups/{groupId}/tree")
    @PreAuthorize("@perm.has('COMMON_CODE','READ')")
    public ResponseEntity<ApiResponse<List<CommonCodeTreeResponse>>> tree(@PathVariable long groupId) {
        return ResponseEntity.ok(ApiResponse.ok(service.tree(groupId)));
    }
}

