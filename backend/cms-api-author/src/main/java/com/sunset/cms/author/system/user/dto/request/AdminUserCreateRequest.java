package com.sunset.cms.author.system.user.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserCreateRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserCreateRequest {

    @NotBlank(message = "사용자ID는 필수입니다.")
    @Size(max = 50)
    private String userId;

    /** 하위 호환. 이메일 필수·임시 비밀번호 발급 플로우에서는 미사용. */
    @Size(max = 20)
    private String password;

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "이메일은 필수입니다.")
    @Email(message = "이메일 형식이 올바르지 않습니다.")
    @Size(max = 255)
    private String email;

    @NotBlank(message = "계정 상태는 필수입니다.")
    @Size(max = 20)
    private String accountStatus;

    @NotNull(message = "역할은 필수입니다.")
    @NotBlank(message = "역할 ID는 필수입니다.")
    @Size(max = 50)
    private String roleId;

    @NotBlank(message = "사용자명은 필수입니다.")
    @Size(max = 100)
    @Setter(AccessLevel.NONE)
    private String username;

    private Long departmentId;

    @Size(max = 50)
    private String phone;

    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private List<Long> groupIds;
    private Long defaultGroupId;

    public void setEmail(String email) {
        if (email == null || email.isBlank()) {
            this.email = null;
            return;
        }
        this.email = email.trim();
    }

    public void setUsername(String username) {
        if (username == null || username.isBlank()) {
            this.username = null;
            return;
        }
        this.username = username.trim();
    }
}
