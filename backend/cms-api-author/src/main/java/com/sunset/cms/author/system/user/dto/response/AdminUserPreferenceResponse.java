package com.sunset.cms.author.system.user.dto.response;

/**
 * AdminUserPreferenceResponse 레코드.
 *
 * 본인 개인 설정 응답. skin은 관리자 스킨(light/dark/sunset)이다.
 */
public record AdminUserPreferenceResponse(String skin) {
}
