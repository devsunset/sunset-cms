package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotNull;

/** 저장 전 CSS 검사 입력. 편집 화면이 줄 번호 오류를 바로 보여줄 때 쓴다. */
public record CssThemeValidateRequest(@NotNull String cssBody) {}
