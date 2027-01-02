package com.sunset.cms.author.system.apitoken.dto.request;

/** cms_api_token_request 등록 내부 파라미터. */
public record ApiTokenRequestWriteInternalRequest(
        String applicantName,
        String organization,
        String email,
        String purpose,
        String requestedScopes,
        int requestedExpiryDays,
        String clientIp) {
}
