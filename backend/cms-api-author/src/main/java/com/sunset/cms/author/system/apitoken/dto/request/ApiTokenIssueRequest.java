package com.sunset.cms.author.system.apitoken.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 관리자 직접 발급 입력(신청 없이 내부·파트너용 토큰을 만들 때). */
public record ApiTokenIssueRequest(
        @NotBlank(message = "토큰 이름을 입력하세요.") @Size(max = 100) String name,
        @NotBlank(message = "소속 기관/회사를 입력하세요.") @Size(max = 200) String organization,
        @NotBlank(message = "연락 이메일을 입력하세요.") @Email @Size(max = 200) String email,
        @Size(max = 1000) String purpose,
        @Size(max = 5) List<String> scopes,
        @Min(1) @Max(730) Integer expiryDays) {
}
