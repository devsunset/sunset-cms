package com.sunset.cms.author.system.request.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

/**
 * PublicAccountRequestCreateRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class PublicAccountRequestCreateRequest {

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "사용자ID는 필수입니다.")
    @Size(max = 50)
    @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "사용자ID는 영문, 숫자, . _ - 만 사용할 수 있습니다.")
    private String requestedUserid;

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "사용자명은 필수입니다.")
    @Size(max = 100)
    @Pattern(regexp = "^[\\p{L}\\p{N}\\s._'-]{1,100}$", message = "사용자명에 사용할 수 없는 문자가 포함되어 있습니다.")
    private String username;

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "이메일은 필수입니다.")
    @Email(message = "이메일 형식이 올바르지 않습니다.")
    @Size(max = 255)
    private String email;

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "전화번호는 필수입니다.")
    @Size(max = 50)
    @Pattern(regexp = "^[+0-9\\s().-]{1,50}$", message = "전화번호는 숫자와 + - ( ) 공백 . 만 사용할 수 있습니다.")
    private String phone;

    @Setter(AccessLevel.NONE)
    @NotBlank(message = "신청 사유는 필수입니다.")
    @Size(max = 2000)
    private String reason;

    @NotNull(message = "역할은 필수입니다.")
    @NotBlank(message = "역할 ID는 필수입니다.")
    @Size(max = 50)
    private String roleId;

    /** 미지정 허용 */
    private Long departmentId;

    @NotNull(message = "계정 유효 시작은 필수입니다.")
    private OffsetDateTime validFrom;

    @NotNull(message = "계정 유효 종료는 필수입니다.")
    private OffsetDateTime validUntil;

    private List<Long> groupIds;

    private Long defaultGroupId;

    public void setRequestedUserid(String requestedUserid) {
        this.requestedUserid = requestedUserid != null ? requestedUserid.trim() : null;
    }

    public void setUsername(String username) {
        if (username == null || username.isBlank()) {
            this.username = null;
            return;
        }
        this.username = username.trim();
    }

    public void setEmail(String email) {
        if (email == null || email.isBlank()) {
            this.email = null;
            return;
        }
        this.email = email.trim();
    }

    public void setPhone(String phone) {
        if (phone == null || phone.isBlank()) {
            this.phone = null;
            return;
        }
        this.phone = phone.trim();
    }

    public void setReason(String reason) {
        if (reason == null) {
            this.reason = null;
            return;
        }
        this.reason = reason.trim();
    }

    /** 비어 있지 않은 전화번호는 숫자 8~15자리여야 한다. */
    @AssertTrue(message = "전화번호 숫자 자릿수를 확인하세요.")
    public boolean isPhoneDigitsValid() {
        if (phone == null || phone.isBlank()) {
            return true;
        }
        long digits = phone.chars().filter(Character::isDigit).count();
        return digits >= 8L && digits <= 15L;
    }
}
