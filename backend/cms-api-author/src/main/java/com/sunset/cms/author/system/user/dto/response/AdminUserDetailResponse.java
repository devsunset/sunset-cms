package com.sunset.cms.author.system.user.dto.response;

import com.sunset.cms.author.system.user.dto.row.AdminUserDetailRow;

import java.time.OffsetDateTime;
import java.util.List;

/** 관리자 사용자 상세 응답. groups는 서비스가 소속 그룹을 채워 넣는다. */
public record AdminUserDetailResponse(
        String userId,
        String email,
        String accountStatus,
        String roleId,
        String roleName,
        String username,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String phone,
        OffsetDateTime lastLoginAt,
        OffsetDateTime validFrom,
        OffsetDateTime validUntil,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        List<AdminUserGroupMembershipResponse> groups) {

    public AdminUserDetailResponse {
        groups = groups != null ? groups : List.of();
    }

    /** 소속 그룹만 교체한 사본을 만든다. */
    public AdminUserDetailResponse withGroups(List<AdminUserGroupMembershipResponse> newGroups) {
        return new AdminUserDetailResponse(
                userId, email, accountStatus, roleId, roleName, username, departmentId,
                departmentCode, departmentName, phone, lastLoginAt, validFrom, validUntil,
                createdAt, updatedAt, newGroups);
    }
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AdminUserDetailResponse from(AdminUserDetailRow row) {
        return row == null ? null : new AdminUserDetailResponse(row.userId(), row.email(), row.accountStatus(), row.roleId(), row.roleName(), row.username(), row.departmentId(), row.departmentCode(), row.departmentName(), row.phone(), row.lastLoginAt(), row.validFrom(), row.validUntil(), row.createdAt(), row.updatedAt(), AdminUserGroupMembershipResponse.fromList(row.groups()));
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AdminUserDetailResponse> fromList(List<AdminUserDetailRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AdminUserDetailResponse::from).toList();
    }

}
