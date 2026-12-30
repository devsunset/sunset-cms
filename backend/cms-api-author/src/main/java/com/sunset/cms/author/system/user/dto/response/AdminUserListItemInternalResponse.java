package com.sunset.cms.author.system.user.dto.response;

import java.time.OffsetDateTime;

/**
 * AdminUserListItemInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminUserListItemResponse로 변환해 내보낸다.
 */
public record AdminUserListItemInternalResponse(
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
        Long listNo) {}
