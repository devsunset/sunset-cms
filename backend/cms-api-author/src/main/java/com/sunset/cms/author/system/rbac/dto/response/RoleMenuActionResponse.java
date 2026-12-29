package com.sunset.cms.author.system.rbac.dto.response;

import java.util.List;
import com.sunset.cms.author.system.rbac.dto.row.RoleMenuActionRow;

/**
 * RoleMenuActionResponse 레코드.
 *
 * 매퍼 조회 행(RoleMenuActionRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record RoleMenuActionResponse(
        String roleId,
        long menuId,
        boolean allowRead,
        boolean allowCreate,
        boolean allowUpdate,
        boolean allowDelete,
        boolean allowExport) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static RoleMenuActionResponse from(RoleMenuActionRow row) {
        return row == null ? null : new RoleMenuActionResponse(row.roleId(), row.menuId(), row.allowRead(), row.allowCreate(), row.allowUpdate(), row.allowDelete(), row.allowExport());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<RoleMenuActionResponse> fromList(List<RoleMenuActionRow> rows) {
        return rows == null ? List.of() : rows.stream().map(RoleMenuActionResponse::from).toList();
    }
}
