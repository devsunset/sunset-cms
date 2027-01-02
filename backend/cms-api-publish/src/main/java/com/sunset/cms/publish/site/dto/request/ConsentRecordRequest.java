package com.sunset.cms.publish.site.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * 방문자 동의 기록 요청. visitorKey는 브라우저가 만든 무작위 키이며
 * 서버에는 해시만 저장된다.
 */
public record ConsentRecordRequest(
        @NotBlank(message = "방문자 키가 필요합니다.")
        @Size(min = 16, max = 128, message = "방문자 키 형식이 올바르지 않습니다.") String visitorKey,
        @NotBlank(message = "동의 구분이 필요합니다.")
        @Pattern(regexp = "GRANT|DENY|WITHDRAW", message = "알 수 없는 동의 구분입니다.") String action,
        @Positive(message = "처리방침 버전이 올바르지 않습니다.") int policyVersion) {
}
