package com.sunset.cms.worker.processing.alert.dto.response;

/** 수신자 이메일 조회 행. */
public record AlertRecipientEmailInternalResponse(
        String userId,
        String email) {
}
