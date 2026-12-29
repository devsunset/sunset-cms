package com.sunset.cms.author.system.rbac.dto.response;

import java.util.List;
import com.sunset.cms.author.system.rbac.dto.row.CmsRoleRow;

/**
 * CmsRoleResponse 레코드.
 *
 * 매퍼 조회 행(CmsRoleRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record CmsRoleResponse(
        String id,
        String name) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static CmsRoleResponse from(CmsRoleRow row) {
        return row == null ? null : new CmsRoleResponse(row.id(), row.name());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<CmsRoleResponse> fromList(List<CmsRoleRow> rows) {
        return rows == null ? List.of() : rows.stream().map(CmsRoleResponse::from).toList();
    }
}
