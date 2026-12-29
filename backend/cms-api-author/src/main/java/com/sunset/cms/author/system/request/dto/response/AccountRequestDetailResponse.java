package com.sunset.cms.author.system.request.dto.response;

import com.sunset.cms.author.system.request.dto.row.AccountRequestDetailRow;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * AccountRequestDetailResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AccountRequestDetailResponse(
        Long id,
        String status,
        String requestedUserid,
        String username,
        String email,
        String phone,
        String reason,
        String requestedRoleId,
        String requestedRoleLabel,
        String requestedRoleName,
        Long departmentId,
        OffsetDateTime validFrom,
        OffsetDateTime validUntil,
        List<Long> groupIds,
        Long defaultGroupId,
    @JsonIgnore
        String requestedGroupMembershipJson,
        String createdUserId,
        String rejectReason,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        OffsetDateTime processedAt,
        String processedBy,
        String processedByUserid) {

    /** 그룹 멤버십 JSON을 풀어 groupIds/defaultGroupId로 채우고 원본 JSON은 비운 사본을 만든다. */
    public AccountRequestDetailResponse withGroupMembership(List<Long> newGroupIds, Long newDefaultGroupId) {
        return new AccountRequestDetailResponse(
                id, status, requestedUserid, username, email, phone, reason, requestedRoleId,
                requestedRoleLabel, requestedRoleName, departmentId, validFrom, validUntil,
                newGroupIds, newDefaultGroupId, null, createdUserId, rejectReason, createdAt,
                updatedAt, processedAt, processedBy, processedByUserid);
    }
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AccountRequestDetailResponse from(AccountRequestDetailRow row) {
        return row == null ? null : new AccountRequestDetailResponse(row.id(), row.status(), row.requestedUserid(), row.username(), row.email(), row.phone(), row.reason(), row.requestedRoleId(), row.requestedRoleLabel(), row.requestedRoleName(), row.departmentId(), row.validFrom(), row.validUntil(), row.groupIds(), row.defaultGroupId(), row.requestedGroupMembershipJson(), row.createdUserId(), row.rejectReason(), row.createdAt(), row.updatedAt(), row.processedAt(), row.processedBy(), row.processedByUserid());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AccountRequestDetailResponse> fromList(List<AccountRequestDetailRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AccountRequestDetailResponse::from).toList();
    }

}
