package com.sunset.cms.author.system.user.dto.request;

import java.time.OffsetDateTime;

/**
 * AdminUserListInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AdminUserListInternalRequest(
        String userIdExact,
        String userId,
        String email,
        String accountStatus,
        String roleName,
        String username,
        Long departmentId,
        String phone,
        OffsetDateTime createdFrom,
        OffsetDateTime createdTo,
        OffsetDateTime lastLoginFrom,
        OffsetDateTime lastLoginTo,
        OffsetDateTime validPeriodFrom,
        OffsetDateTime validPeriodTo,
        String sortBy,
        String sortDir,
        int page,
        int size) {}

