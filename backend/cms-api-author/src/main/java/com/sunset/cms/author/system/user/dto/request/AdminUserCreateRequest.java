package com.sunset.cms.author.system.user.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * AdminUserCreateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AdminUserCreateRequest(
    @NotBlank(message = "사용자ID는 필수입니다.")
    @Size(max = 50)
        String userId,
    @Size(max = 20)
        String password,
    @NotBlank(message = "이메일은 필수입니다.")
    @Email(message = "이메일 형식이 올바르지 않습니다.")
    @Size(max = 255)
        String email,
    @NotBlank(message = "계정 상태는 필수입니다.")
    @Size(max = 20)
        String accountStatus,
    @NotNull(message = "역할은 필수입니다.")
    @NotBlank(message = "역할 ID는 필수입니다.")
    @Size(max = 50)
        String roleId,
    @NotBlank(message = "사용자명은 필수입니다.")
    @Size(max = 100)
        String username,
        Long departmentId,
    @Size(max = 50)
        String phone,
        OffsetDateTime validFrom,
        OffsetDateTime validUntil,
        List<Long> groupIds,
        Long defaultGroupId) {

    public AdminUserCreateRequest {
        email = blankToNull(email);
        username = blankToNull(username);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
