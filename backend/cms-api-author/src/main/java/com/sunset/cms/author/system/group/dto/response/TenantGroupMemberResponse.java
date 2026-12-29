package com.sunset.cms.author.system.group.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.system.group.dto.row.TenantGroupMemberRow;

/**
 * TenantGroupMemberResponse 레코드.
 *
 * 매퍼 조회 행(TenantGroupMemberRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TenantGroupMemberResponse(
        String userId,
        String username,
        String email,
        String roleId,
        String accountStatus,
        Boolean isDefault,
        OffsetDateTime joinedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TenantGroupMemberResponse from(TenantGroupMemberRow row) {
        return row == null ? null : new TenantGroupMemberResponse(row.userId(), row.username(), row.email(), row.roleId(), row.accountStatus(), row.isDefault(), row.joinedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TenantGroupMemberResponse> fromList(List<TenantGroupMemberRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TenantGroupMemberResponse::from).toList();
    }
}
