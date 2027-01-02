package com.sunset.cms.author.system.apitoken.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 외부 사용자의 API 사용 신청 입력(비로그인 공개 신청). */
public record ApiTokenRequestCreateRequest(
        @NotBlank(message = "신청자 이름을 입력하세요.")
        @Size(max = 100, message = "신청자 이름은 100자 이하여야 합니다.")
        String applicantName,
        @NotBlank(message = "소속 기관/회사를 입력하세요.")
        @Size(max = 200, message = "소속은 200자 이하여야 합니다.")
        String organization,
        @NotBlank(message = "연락 이메일을 입력하세요.")
        @Email(message = "이메일 형식이 올바르지 않습니다.")
        @Size(max = 200, message = "이메일은 200자 이하여야 합니다.")
        String email,
        @NotBlank(message = "사용 목적을 입력하세요.")
        @Size(max = 1000, message = "사용 목적은 1000자 이하여야 합니다.")
        String purpose,
        @Size(max = 5, message = "권한 범위는 최대 5개까지 신청할 수 있습니다.")
        List<String> scopes,
        @Min(value = 1, message = "희망 사용 기간은 1일 이상이어야 합니다.")
        @Max(value = 730, message = "희망 사용 기간은 730일 이하여야 합니다.")
        Integer expiryDays) {
}
