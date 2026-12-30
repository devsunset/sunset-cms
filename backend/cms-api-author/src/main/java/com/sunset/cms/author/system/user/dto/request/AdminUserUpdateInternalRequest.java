package com.sunset.cms.author.system.user.dto.request;

import java.time.OffsetDateTime;

/**
 * AdminUserUpdateInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AdminUserUpdateInternalRequest(
        String loginId,
        String updatedBy,
        String userId,
        Boolean emailTouched,
        String email,
        String accountStatus,
        String roleId,
        Boolean usernameTouched,
        String username,
        Boolean departmentIdTouched,
        Long departmentId,
        Boolean phoneTouched,
        String phone,
        OffsetDateTime validFrom,
        OffsetDateTime validUntil) {
}
