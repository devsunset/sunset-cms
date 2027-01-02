package com.sunset.cms.author.system.apitoken.dto.request;

import java.time.LocalDateTime;

/** cms_api_token 등록 내부 파라미터. 해시만 담고 평문은 담지 않는다. */
public record ApiTokenWriteInternalRequest(
        String name,
        String organization,
        String email,
        String purpose,
        String scopes,
        String tokenPrefix,
        String tokenHash,
        LocalDateTime expiresAt,
        String createdBy) {
}
