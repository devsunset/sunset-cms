package com.sunset.cms.author.site.css.dto.response;

import com.sunset.cms.common.css.CssThemeValidationError;
import java.util.List;

/** 저장 전 CSS 검사 결과. valid가 false이면 errors의 줄 번호를 편집 화면에 표시한다. */
public record CssThemeValidateResponse(boolean valid, List<CssThemeValidationErrorResponse> errors) {

    public static CssThemeValidateResponse from(List<CssThemeValidationError> errors) {
        List<CssThemeValidationError> safe = errors == null ? List.of() : errors;
        return new CssThemeValidateResponse(
                safe.isEmpty(),
                safe.stream().map(CssThemeValidationErrorResponse::from).toList());
    }
}
