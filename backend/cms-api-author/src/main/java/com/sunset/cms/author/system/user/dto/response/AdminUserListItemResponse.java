package com.sunset.cms.author.system.user.dto.response;

import com.sunset.cms.author.system.user.dto.row.AdminUserListItemRow;

import java.util.List;

import java.time.OffsetDateTime;

/**
 * AdminUserListItemResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AdminUserListItemResponse(
        String userId,
        String email,
        String accountStatus,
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
        Long listNo) {

    /** listNo만 교체한 사본을 만든다. */
    public AdminUserListItemResponse withListNo(Long newListNo) {
        return new AdminUserListItemResponse(userId, email, accountStatus, roleName, username, departmentId, departmentCode, departmentName, phone, lastLoginAt, validFrom, validUntil, createdAt, updatedAt, newListNo);
    }
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AdminUserListItemResponse from(AdminUserListItemRow row) {
        return row == null ? null : new AdminUserListItemResponse(row.userId(), row.email(), row.accountStatus(), row.roleName(), row.username(), row.departmentId(), row.departmentCode(), row.departmentName(), row.phone(), row.lastLoginAt(), row.validFrom(), row.validUntil(), row.createdAt(), row.updatedAt(), row.listNo());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AdminUserListItemResponse> fromList(List<AdminUserListItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AdminUserListItemResponse::from).toList();
    }

}
