package com.sunset.cms.author.system.rbac.controller;

import com.sunset.cms.author.system.rbac.dto.row.CmsMenuRow;
import com.sunset.cms.author.system.rbac.dto.request.MenuDescriptionUpdateRequest;
import com.sunset.cms.author.system.rbac.dto.request.MenuReorderRequest;
import com.sunset.cms.author.system.rbac.dto.response.RbacMatrixResponse;
import com.sunset.cms.author.system.rbac.dto.request.RoleMenuAccessPatchRequest;
import com.sunset.cms.author.system.rbac.dto.request.RoleMenuActionPatchRequest;
import com.sunset.cms.author.system.rbac.mapper.RbacMapper;
import com.sunset.cms.author.system.rbac.service.RbacMatrixService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * RbacAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "RBAC Admin", description = "메뉴·권한 관리 API (RBAC_ADMIN)")
@RestController
@RequestMapping("/api/admin/system/rbac")
@RequiredArgsConstructor
public class RbacAdminController {

    private final RbacMapper rbacMapper;
    private final RbacMatrixService rbacMatrixService;

    @Operation(summary = "메뉴 목록(관리)", description = "cms_menu 전체 조회.")
    @GetMapping("/menus")
    @PreAuthorize("@perm.has('RBAC_ADMIN','READ')")
    public ResponseEntity<ApiResponse<List<CmsMenuRow>>> listMenusForAdmin() {
        List<CmsMenuRow> rows = rbacMapper.selectAllMenusForAdmin();
        return ResponseEntity.ok(ApiResponse.ok(rows));
    }

    @Operation(summary = "역할×메뉴 권한 매트릭스", description = "메뉴 접근(O/X) 및 세부 액션(CRUD·엑셀) 전체 스냅샷")
    @GetMapping("/matrix")
    @PreAuthorize("@perm.has('RBAC_ADMIN','READ')")
    public ResponseEntity<ApiResponse<RbacMatrixResponse>> getMatrix() {
        return ResponseEntity.ok(ApiResponse.ok(rbacMatrixService.getMatrix()));
    }

    @Operation(summary = "메뉴 접근(O/X) 수정", description = "cms_role_menu_access 및 cms_role_permission 동기화")
    @PatchMapping("/matrix/access")
    @PreAuthorize("@perm.has('RBAC_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> patchMatrixAccess(@RequestBody @Valid RoleMenuAccessPatchRequest body) {
        rbacMatrixService.patchAccess(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "메뉴별 세부 액션 수정", description = "cms_role_menu_action 및 cms_role_permission 동기화")
    @PatchMapping("/matrix/actions")
    @PreAuthorize("@perm.has('RBAC_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> patchMatrixActions(@RequestBody @Valid RoleMenuActionPatchRequest body) {
        rbacMatrixService.patchActions(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(
            summary = "메뉴 설명·메타 수정",
            description = "cms_menu.description 및 supports_excel_export(Action 제어 다운로드 컬럼 노출). null 필드는 변경하지 않음.")
    @PatchMapping("/menus/{id}/description")
    @PreAuthorize("@perm.has('RBAC_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> updateMenuDescription(
            @PathVariable long id, @RequestBody @Valid MenuDescriptionUpdateRequest body) {
        rbacMatrixService.updateMenuSettings(id, body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "같은 그룹 내 메뉴 순서 변경", description = "group_label 기준으로 전달한 menuIdsInOrder 순서대로 sort_order 갱신")
    @PatchMapping("/menus/reorder")
    @PreAuthorize("@perm.has('RBAC_ADMIN','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> reorderMenus(@RequestBody @Valid MenuReorderRequest body) {
        rbacMatrixService.reorderMenus(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }
}
