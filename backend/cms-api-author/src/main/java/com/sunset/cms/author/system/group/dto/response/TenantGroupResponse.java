package com.sunset.cms.author.system.group.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.system.group.dto.row.TenantGroupRow;

/**
 * TenantGroupResponse 레코드.
 *
 * 매퍼 조회 행(TenantGroupRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TenantGroupResponse(
        Long id,
        String code,
        String name,
        String description,
        Boolean enabled,
        Integer sortOrder,
        Long memberCount,
        Long defaultMemberCount,
        Long assetCount,
        Long childCount,
        Long permissionCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TenantGroupResponse from(TenantGroupRow row) {
        return row == null ? null : new TenantGroupResponse(row.id(), row.code(), row.name(), row.description(), row.enabled(), row.sortOrder(), row.memberCount(), row.defaultMemberCount(), row.assetCount(), row.childCount(), row.permissionCount(), row.createdAt(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TenantGroupResponse> fromList(List<TenantGroupRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TenantGroupResponse::from).toList();
    }
}
