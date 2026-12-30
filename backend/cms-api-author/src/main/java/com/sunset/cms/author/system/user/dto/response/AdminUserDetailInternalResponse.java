package com.sunset.cms.author.system.user.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * AdminUserDetailInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminUserDetailResponse로 변환해 내보낸다.
 */
public record AdminUserDetailInternalResponse(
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
        List<AdminUserGroupMembershipInternalResponse> groups) {}
