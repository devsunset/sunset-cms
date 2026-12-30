package com.sunset.cms.author.site.css.dto.response;

import com.sunset.cms.common.css.CssThemeValidationError;

/** CSS 검사 오류 한 건(줄 번호 + 쉬운 설명). */
public record CssThemeValidationErrorResponse(int line, String message) {

    public static CssThemeValidationErrorResponse from(CssThemeValidationError error) {
        return new CssThemeValidationErrorResponse(error.line(), error.message());
    }
}
