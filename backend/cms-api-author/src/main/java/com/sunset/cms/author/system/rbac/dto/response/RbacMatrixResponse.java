package com.sunset.cms.author.system.rbac.dto.response;

import com.sunset.cms.author.system.rbac.dto.row.CmsMenuRow;
import com.sunset.cms.author.system.rbac.dto.row.CmsRoleRow;
import com.sunset.cms.author.system.rbac.dto.row.RoleMenuAccessRow;
import com.sunset.cms.author.system.rbac.dto.row.RoleMenuActionRow;

import java.util.List;
/**
 * RbacMatrixResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record RbacMatrixResponse(
        List<CmsRoleRow> roles,
        List<CmsMenuRow> menus,
        List<RoleMenuAccessRow> access,
        List<RoleMenuActionRow> actions) {
}
