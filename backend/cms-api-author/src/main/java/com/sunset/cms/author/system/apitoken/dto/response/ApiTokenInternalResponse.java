package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDateTime;

/** API 토큰 조회 행. 해시와 평문은 포함하지 않는다. */
public record ApiTokenInternalResponse(
        Long id,
        String name,
        String organization,
        String email,
        String purpose,
        String scopes,
        String tokenPrefix,
        String status,
        LocalDateTime expiresAt,
        LocalDateTime revokedAt,
        String revokedBy,
        String revokeReason,
        Long usageCount,
        LocalDateTime lastUsedAt,
        String lastUsedIp,
        String createdBy,
        LocalDateTime createdAt) {
}
