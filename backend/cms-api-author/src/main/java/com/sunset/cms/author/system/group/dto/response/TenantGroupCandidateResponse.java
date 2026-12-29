package com.sunset.cms.author.system.group.dto.response;

import java.util.List;
import com.sunset.cms.author.system.group.dto.row.TenantGroupCandidateRow;

/**
 * TenantGroupCandidateResponse 레코드.
 *
 * 매퍼 조회 행(TenantGroupCandidateRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TenantGroupCandidateResponse(
        String userId,
        String username,
        String email,
        String roleId,
        String accountStatus,
        Long groupCount,
        String defaultGroupName) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TenantGroupCandidateResponse from(TenantGroupCandidateRow row) {
        return row == null ? null : new TenantGroupCandidateResponse(row.userId(), row.username(), row.email(), row.roleId(), row.accountStatus(), row.groupCount(), row.defaultGroupName());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TenantGroupCandidateResponse> fromList(List<TenantGroupCandidateRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TenantGroupCandidateResponse::from).toList();
    }
}
