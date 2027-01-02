package com.sunset.cms.author.system.identity.dto.response;

/** SCIM 토큰 발급 응답. 원문 토큰은 이 응답에서 한 번만 확인할 수 있다. */
public record ScimTokenResponse(String token, String scimBasePath) {}
