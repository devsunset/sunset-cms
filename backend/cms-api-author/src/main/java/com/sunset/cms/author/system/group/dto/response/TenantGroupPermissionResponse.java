package com.sunset.cms.author.system.group.dto.response;

import java.util.List;
import com.sunset.cms.author.system.group.dto.row.TenantGroupPermissionRow;

/**
 * TenantGroupPermissionResponse 레코드.
 *
 * 매퍼 조회 행(TenantGroupPermissionRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TenantGroupPermissionResponse(
        String resourceCode,
        String action) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TenantGroupPermissionResponse from(TenantGroupPermissionRow row) {
        return row == null ? null : new TenantGroupPermissionResponse(row.resourceCode(), row.action());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TenantGroupPermissionResponse> fromList(List<TenantGroupPermissionRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TenantGroupPermissionResponse::from).toList();
    }
}
