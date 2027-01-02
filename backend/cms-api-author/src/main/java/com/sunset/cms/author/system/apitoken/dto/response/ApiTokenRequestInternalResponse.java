package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDateTime;

/** API 신청 조회 행. */
public record ApiTokenRequestInternalResponse(
        Long id,
        String applicantName,
        String organization,
        String email,
        String purpose,
        String requestedScopes,
        Integer requestedExpiryDays,
        String status,
        String reviewedBy,
        LocalDateTime reviewedAt,
        String reviewNote,
        Long issuedTokenId,
        LocalDateTime createdAt) {
}
