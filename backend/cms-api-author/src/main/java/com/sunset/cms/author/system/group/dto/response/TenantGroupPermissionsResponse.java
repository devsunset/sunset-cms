package com.sunset.cms.author.system.group.dto.response;

import com.sunset.cms.author.system.group.dto.row.TenantGroupPermissionCatalogRow;
import com.sunset.cms.author.system.group.dto.row.TenantGroupPermissionRow;
import java.util.List;

/**
 * TenantGroupPermissionsResponse 레코드.
 *
 * 그룹 추가 권한 조회 응답이다. 현재 부여된 {@code permissions}와 함께
 * 부여 가능한 전체 카탈로그({@code catalog})를 내려 화면이 별도 조회 없이
 * 체크박스 매트릭스를 그릴 수 있게 한다.
 */
public record TenantGroupPermissionsResponse(
        long groupId,
        String groupCode,
        boolean enabled,
        List<TenantGroupPermissionRow> permissions,
        List<TenantGroupPermissionCatalogRow> catalog) {
}
