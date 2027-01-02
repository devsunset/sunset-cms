package com.sunset.cms.author.system.apitoken.dto.request;

/** 신청 승인·반려 처리 내부 파라미터. */
public record ApiTokenRequestReviewInternalRequest(
        Long id,
        String status,
        String reviewedBy,
        String reviewNote,
        Long issuedTokenId) {
}
