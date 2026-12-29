package com.sunset.cms.author.system.rbac.dto.response;

import java.util.List;
import com.sunset.cms.author.system.rbac.dto.row.CmsMenuRow;

/**
 * CmsMenuResponse 레코드.
 *
 * 매퍼 조회 행(CmsMenuRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record CmsMenuResponse(
        Long id,
        String groupLabel,
        int groupSortOrder,
        int sortOrder,
        String label,
        String href,
        String iconKey,
        String description,
        boolean enabled,
        boolean sidebarVisible,
        String resourceCode,
        String requiredAction,
        String matchMode,
        boolean supportsExcelExport) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static CmsMenuResponse from(CmsMenuRow row) {
        return row == null ? null : new CmsMenuResponse(row.id(), row.groupLabel(), row.groupSortOrder(), row.sortOrder(), row.label(), row.href(), row.iconKey(), row.description(), row.enabled(), row.sidebarVisible(), row.resourceCode(), row.requiredAction(), row.matchMode(), row.supportsExcelExport());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<CmsMenuResponse> fromList(List<CmsMenuRow> rows) {
        return rows == null ? List.of() : rows.stream().map(CmsMenuResponse::from).toList();
    }
}
