package com.sunset.cms.author.system.request.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;

/** 공개 계정 신청 요청. 문자열 필드는 생성 시점에 정규화한다(공백 제거, 빈 값은 null). */
public record PublicAccountRequestCreateRequest(
    @NotBlank(message = "사용자ID는 필수입니다.")
    @Size(max = 50)
    @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "사용자ID는 영문, 숫자, . _ - 만 사용할 수 있습니다.")
        String requestedUserid,
    @NotBlank(message = "사용자명은 필수입니다.")
    @Size(max = 100)
    @Pattern(regexp = "^[\\p{L}\\p{N}\\s._'-]{1,100}$", message = "사용자명에 사용할 수 없는 문자가 포함되어 있습니다.")
        String username,
    @NotBlank(message = "이메일은 필수입니다.")
    @Email(message = "이메일 형식이 올바르지 않습니다.")
    @Size(max = 255)
        String email,
    @NotBlank(message = "전화번호는 필수입니다.")
    @Size(max = 50)
    @Pattern(regexp = "^[+0-9\\s().-]{1,50}$", message = "전화번호는 숫자와 + - ( ) 공백 . 만 사용할 수 있습니다.")
        String phone,
    @NotBlank(message = "신청 사유는 필수입니다.")
    @Size(max = 2000)
        String reason,
    @NotNull(message = "역할은 필수입니다.")
    @NotBlank(message = "역할 ID는 필수입니다.")
    @Size(max = 50)
        String roleId,
        Long departmentId,
    @NotNull(message = "계정 유효 시작은 필수입니다.")
        OffsetDateTime validFrom,
    @NotNull(message = "계정 유효 종료는 필수입니다.")
        OffsetDateTime validUntil,
        List<Long> groupIds,
        Long defaultGroupId) {

    public PublicAccountRequestCreateRequest {
        requestedUserid = requestedUserid != null ? requestedUserid.trim() : null;
        username = blankToNull(username);
        email = blankToNull(email);
        phone = blankToNull(phone);
        reason = reason != null ? reason.trim() : null;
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

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
