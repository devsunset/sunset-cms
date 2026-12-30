package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * CSS 테마 생성 입력. source는 생성 시 확정되며 이후 수정할 수 없다.
 * 생략하면 MANUAL(직접 편집)로 본다. SAMPLE은 서버가 내장 샘플 본문과
 * 같은지 검증하므로 임의 CSS를 샘플로 표시할 수 없다.
 */
public record CssThemeCreateRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 500) String description,
        @NotBlank String cssBody,
        @Pattern(regexp = "(?i)SAMPLE|UPLOAD|MANUAL",
                message = "source는 SAMPLE, UPLOAD, MANUAL 중 하나여야 합니다.") String source) {}
