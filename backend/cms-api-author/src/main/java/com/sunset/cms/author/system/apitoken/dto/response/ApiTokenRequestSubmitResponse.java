package com.sunset.cms.author.system.apitoken.dto.response;

/** 공개 신청 접수 응답. 승인 전까지 토큰은 발급되지 않는다. */
public record ApiTokenRequestSubmitResponse(Long requestId, String status, String message) {
}
