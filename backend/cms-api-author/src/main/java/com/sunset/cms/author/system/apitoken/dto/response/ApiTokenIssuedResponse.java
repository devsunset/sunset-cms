package com.sunset.cms.author.system.apitoken.dto.response;

/**
 * 토큰 발급 응답. plainToken은 이 응답에서만 한 번 노출되며 다시 조회할 수 없다.
 * 신청자에게 안전한 경로로 전달해야 한다.
 */
public record ApiTokenIssuedResponse(String plainToken, ApiTokenResponse token) {
}
