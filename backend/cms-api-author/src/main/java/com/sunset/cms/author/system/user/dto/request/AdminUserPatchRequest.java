package com.sunset.cms.author.system.user.dto.request;

import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * AdminUserPatchRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AdminUserPatchRequest(
    @Size(max = 50)
        String userId,
    @Size(max = 255)
        String email,
    @Size(max = 20)
        String accountStatus,
    @Size(max = 50)
        String roleId,
    @Size(max = 100)
        String username,
        Long departmentId,
    @Size(max = 50)
        String phone,
        OffsetDateTime validFrom,
        OffsetDateTime validUntil,
        List<Long> groupIds,
        Long defaultGroupId) {
}
