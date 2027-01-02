package com.sunset.cms.author.site.consent.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * 개인정보 처리방침 저장 요청. 저장하면 버전이 올라가 방문자에게 동의
 * 배너가 다시 표시된다.
 */
public record PrivacyPolicyUpdateRequest(
        @NotBlank(message = "제목을 입력해 주세요.")
        @Size(max = 200, message = "제목은 200자 이하여야 합니다.") String title,
        @NotBlank(message = "처리방침 본문을 입력해 주세요.")
        @Size(max = 100_000, message = "본문은 100,000자 이하여야 합니다.") String body,
        @NotBlank(message = "동의 배너 안내 문구를 입력해 주세요.")
        @Size(max = 500, message = "배너 문구는 500자 이하여야 합니다.") String bannerMessage,
        LocalDate effectiveAt,
        boolean published) {
}
