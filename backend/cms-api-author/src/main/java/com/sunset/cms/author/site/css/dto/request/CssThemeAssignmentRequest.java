package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

/**
 * CSS 테마 할당 설정 입력.
 * scope가 SITE(전체)·HOME(메인)이면 targetId는 비우고, MENU(공개 메뉴)·CONTENT(게시물)이면 대상 id를 넣는다.
 */
public record CssThemeAssignmentRequest(
        @NotBlank @Pattern(regexp = "(?i)SITE|HOME|MENU|CONTENT",
                message = "scope는 SITE, HOME, MENU, CONTENT 중 하나여야 합니다.") String scope,
        @Positive Long targetId,
        @NotNull @Positive Long themeId) {}
