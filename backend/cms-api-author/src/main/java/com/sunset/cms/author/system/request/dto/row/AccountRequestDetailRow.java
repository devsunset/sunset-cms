package com.sunset.cms.author.system.request.dto.row;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * AccountRequestDetailRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AccountRequestDetailResponse로 변환해 내보낸다.
 */
public record AccountRequestDetailRow(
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
        String requestedGroupMembershipJson,
        String createdUserId,
        String rejectReason,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        OffsetDateTime processedAt,
        String processedBy,
        String processedByUserid) {}
