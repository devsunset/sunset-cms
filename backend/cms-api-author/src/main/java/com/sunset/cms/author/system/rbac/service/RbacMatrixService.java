package com.sunset.cms.author.system.rbac.service;

import com.sunset.cms.author.system.rbac.dto.response.CmsMenuResponse;
import com.sunset.cms.author.system.rbac.dto.response.RoleMenuActionResponse;
import com.sunset.cms.author.system.rbac.dto.response.RoleMenuAccessResponse;
import com.sunset.cms.author.system.rbac.dto.response.CmsRoleResponse;

import com.sunset.cms.author.system.rbac.dto.request.MenuDescriptionUpdateRequest;
import com.sunset.cms.author.system.rbac.dto.request.MenuReorderRequest;
import com.sunset.cms.author.system.rbac.dto.response.RbacMatrixResponse;
import com.sunset.cms.author.system.rbac.dto.request.RoleMenuAccessPatchRequest;
import com.sunset.cms.author.system.rbac.dto.request.RoleMenuActionPatchRequest;
import com.sunset.cms.author.system.rbac.mapper.RbacMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * RbacMatrixService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class RbacMatrixService {

    private final RbacMapper rbacMapper;
    private final RbacPermissionService rbacPermissionService;

    public List<CmsMenuResponse> listMenusForAdmin() {
        return CmsMenuResponse.fromList(rbacMapper.selectAllMenusForAdmin());
    }

    public RbacMatrixResponse getMatrix() {
        return new RbacMatrixResponse(
                CmsRoleResponse.fromList(rbacMapper.selectAllRolesOrdered()),
                CmsMenuResponse.fromList(rbacMapper.selectAllMenusForAdmin()),
                RoleMenuAccessResponse.fromList(rbacMapper.selectAllRoleMenuAccess()),
                RoleMenuActionResponse.fromList(rbacMapper.selectAllRoleMenuActions()));
    }

    /**
     * 메뉴 설명·supports_excel_export 메타 갱신. 엑셀 메타를 끄면 해당 메뉴의 allow_export를 모두 해제하고 역할별 권한 키를 동기화한다.
     */
    @Transactional
    public void updateMenuSettings(long id, MenuDescriptionUpdateRequest body) {
        if (body.description() == null && body.supportsExcelExport() == null && body.sidebarVisible() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        if (body.description() != null) {
            updateMenuDescriptionOrThrow(id, body.description());
        }
        if (body.supportsExcelExport() != null) {
            updateMenuSupportsExcelExportOrThrow(id, body.supportsExcelExport());
        }
        if (body.sidebarVisible() != null) {
            updateMenuSidebarVisibleOrThrow(id, body.sidebarVisible());
        }
    }

    private void updateMenuDescriptionOrThrow(long id, String description) {
        int updated = rbacMapper.updateMenuDescription(id, description);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private void updateMenuSupportsExcelExportOrThrow(long id, boolean supportsExcelExport) {
        int updated = rbacMapper.updateMenuSupportsExcelExport(id, supportsExcelExport);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (!supportsExcelExport) {
            clearExportFlagsAndSyncRoles(id);
        }
    }

    private void updateMenuSidebarVisibleOrThrow(long id, boolean sidebarVisible) {
        int updated = rbacMapper.updateMenuSidebarVisible(id, sidebarVisible);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private void clearExportFlagsAndSyncRoles(long menuId) {
        rbacMapper.clearAllowExportForMenu(menuId);
        List<String> roleIds = rbacMapper.selectRoleIdsForMenuActions(menuId);
        if (roleIds == null) {
            return;
        }
        for (String rid : roleIds) {
            if (rid != null && !rid.isBlank()) {
                rbacPermissionService.syncRolePermissionsFromMenuMatrix(rid);
            }
        }
    }

    @Transactional
    public void patchAccess(RoleMenuAccessPatchRequest req) {
        boolean allowed = Boolean.TRUE.equals(req.allowed());
        rbacMapper.upsertRoleMenuAccess(req.roleId(), req.menuId(), allowed);
        if (!allowed) {
            rbacMapper.upsertRoleMenuAction(req.roleId(), req.menuId(), false, false, false, false, false);
        }
        rbacPermissionService.syncRolePermissionsFromMenuMatrix(req.roleId());
    }

    @Transactional
    public void patchActions(RoleMenuActionPatchRequest req) {
        Boolean accessAllowed = rbacMapper.selectRoleMenuAllowed(req.roleId(), req.menuId());
        if (accessAllowed == null || !accessAllowed) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        rbacMapper.upsertRoleMenuAction(
                req.roleId(),
                req.menuId(),
                req.allowRead(),
                req.allowCreate(),
                req.allowUpdate(),
                req.allowDelete(),
                req.allowExport());
        rbacPermissionService.syncRolePermissionsFromMenuMatrix(req.roleId());
    }

    /**
     * 같은 그룹 내 메뉴 순서만 변경. 요청 id 집합이 DB 그룹과 일치해야 함.
     */
    @Transactional
    public void reorderMenus(MenuReorderRequest req) {
        List<Long> dbIds = rbacMapper.selectMenuIdsByGroupLabel(req.groupLabel());
        if (dbIds.isEmpty()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        List<Long> ordered = req.menuIdsInOrder();
        if (ordered.size() != dbIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        if (ordered.size() != new HashSet<>(ordered).size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        Set<Long> dbSet = new HashSet<>(dbIds);
        Set<Long> reqSet = new HashSet<>(ordered);
        if (!dbSet.equals(reqSet)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        for (int i = 0; i < ordered.size(); i++) {
            rbacMapper.updateMenuSortOrder(ordered.get(i), i + 1);
        }
    }
}
