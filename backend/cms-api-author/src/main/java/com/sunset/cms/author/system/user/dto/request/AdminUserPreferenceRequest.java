package com.sunset.cms.author.system.user.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * AdminUserPreferenceRequest 레코드.
 *
 * 본인 개인 설정 저장 요청. skin은 light/dark/sunset 중 하나만 허용한다.
 */
public record AdminUserPreferenceRequest(
        @NotBlank @Pattern(regexp = "light|dark|sunset", message = "스킨은 light, dark, sunset 중 하나여야 합니다.")
        String skin) {
}
