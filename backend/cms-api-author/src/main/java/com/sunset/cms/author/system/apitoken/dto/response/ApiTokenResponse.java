package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/**
 * API 토큰 응답. status는 ACTIVE·REVOKED에 만료를 반영한 EXPIRED까지 포함한다.
 * 평문 토큰은 발급 응답(ApiTokenIssuedResponse)에서만 한 번 보여준다.
 */
public record ApiTokenResponse(
        Long id,
        String name,
        String organization,
        String email,
        String purpose,
        List<String> scopes,
        String tokenPrefix,
        String status,
        LocalDateTime expiresAt,
        LocalDateTime revokedAt,
        String revokeReason,
        Long usageCount,
        LocalDateTime lastUsedAt,
        String lastUsedIp,
        LocalDateTime createdAt) {
}
