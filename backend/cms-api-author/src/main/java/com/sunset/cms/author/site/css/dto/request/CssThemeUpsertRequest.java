package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** CSS 테마 생성·수정 입력. 본문 크기와 보안 규칙은 서비스가 줄 번호와 함께 검사한다. */
public record CssThemeUpsertRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 500) String description,
        @NotBlank String cssBody) {}
