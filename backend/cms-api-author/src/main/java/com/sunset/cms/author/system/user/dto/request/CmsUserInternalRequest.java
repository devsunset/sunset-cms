package com.sunset.cms.author.system.user.dto.request;

import java.time.OffsetDateTime;

/**
 * CmsUserInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record CmsUserInternalRequest(
        String userIdExact,
        String userIdContains,
        String emailContains,
        String accountStatus,
        String roleNameContains,
        String usernameContains,
        Long departmentId,
        String phoneContains,
        OffsetDateTime createdFrom,
        OffsetDateTime createdTo,
        OffsetDateTime lastLoginFrom,
        OffsetDateTime lastLoginTo,
        OffsetDateTime validPeriodFrom,
        OffsetDateTime validPeriodTo,
        String sortBy,
        String sortDir,
        int offset,
        int limit) {

    /** offset/limit만 교체한 사본을 만든다. */
    public CmsUserInternalRequest withPaging(int newOffset, int newLimit) {
        return new CmsUserInternalRequest(userIdExact, userIdContains, emailContains, accountStatus, roleNameContains, usernameContains, departmentId, phoneContains, createdFrom, createdTo, lastLoginFrom, lastLoginTo, validPeriodFrom, validPeriodTo, sortBy, sortDir, newOffset, newLimit);
    }
}
