package com.sunset.cms.author.site.cache.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
/**
 * PublishCacheFlushRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PublishCacheFlushRequest(
        @Pattern(
                regexp = "ALL|CONTENT_ONLY|MODULES_ONLY",
                message = "scope는 ALL, CONTENT_ONLY, MODULES_ONLY 중 하나여야 합니다.")
        String scope,
        @NotBlank(message = "reason은 필수입니다.")
        @Size(max = 500, message = "reason은 500자 이하여야 합니다.")
        String reason,
        Boolean prewarm) {}

