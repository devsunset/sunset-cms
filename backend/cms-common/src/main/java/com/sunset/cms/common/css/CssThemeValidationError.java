package com.sunset.cms.common.css;

/**
 * CSS 테마 검증 오류 한 건. 줄 번호와 운영자가 바로 고칠 수 있는 쉬운 설명을 함께 담는다.
 */
public record CssThemeValidationError(int line, String message) {}
