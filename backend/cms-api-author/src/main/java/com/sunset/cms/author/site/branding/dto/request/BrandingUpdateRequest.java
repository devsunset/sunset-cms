package com.sunset.cms.author.site.branding.dto.request;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 브랜딩 텍스트 항목 수정. 빈 문자열·null은 "기본값(환경변수) 사용"으로 저장한다.
 */
public record BrandingUpdateRequest(
        @Size(max = 80, message = "사이트 이름은 80자 이하여야 합니다.") String siteName,
        @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "대표 색은 #RRGGBB 형식이어야 합니다.")
        String primaryColor) {
}
