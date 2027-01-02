package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/** API 신청 응답. */
public record ApiTokenRequestResponse(
        Long id,
        String applicantName,
        String organization,
        String email,
        String purpose,
        List<String> requestedScopes,
        Integer requestedExpiryDays,
        String status,
        String reviewedBy,
        LocalDateTime reviewedAt,
        String reviewNote,
        Long issuedTokenId,
        LocalDateTime createdAt) {
}
