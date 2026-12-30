package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * CSS 테마 수정 입력.
 * expectedVersion은 편집을 시작할 때 본 테마 version이며, 그 사이 다른
 * 수정이 있었으면 서버가 409로 거부한다(동시 수정 덮어쓰기 방지).
 * source는 생성 시 확정된 출처라 바꿀 수 없고, 보내면 기존 값과 같아야 한다.
 */
public record CssThemeUpdateRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 500) String description,
        @NotBlank String cssBody,
        @Pattern(regexp = "(?i)SAMPLE|UPLOAD|MANUAL",
                message = "source는 SAMPLE, UPLOAD, MANUAL 중 하나여야 합니다.") String source,
        @NotNull(message = "expectedVersion은 필수입니다. 테마를 다시 불러온 뒤 수정해 주세요.")
        @Positive Integer expectedVersion) {}
