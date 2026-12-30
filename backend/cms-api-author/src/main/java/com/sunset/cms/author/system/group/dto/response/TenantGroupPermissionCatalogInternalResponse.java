package com.sunset.cms.author.system.group.dto.response;

/**
 * TenantGroupPermissionCatalogInternalResponse 레코드.
 *
 * 그룹에 부여할 수 있는 리소스 카탈로그 한 행이다. 메뉴({@code cms_menu})와
 * 역할 권한({@code cms_role_permission})에 등장하는 리소스를 합친 것이며,
 * {@code menuLabels}는 해당 리소스를 쓰는 메뉴명 목록(쉼표 구분)이다.
 * {@code supportsExport}가 false면 엑셀 다운로드(EXPORT_EXCEL)는 부여할 수 없다.
 */
public record TenantGroupPermissionCatalogInternalResponse(
        String resourceCode,
        String menuLabels,
        String groupLabels,
        Boolean supportsExport) {
}
