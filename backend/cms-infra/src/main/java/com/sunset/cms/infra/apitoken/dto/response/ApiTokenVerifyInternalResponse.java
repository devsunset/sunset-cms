package com.sunset.cms.infra.apitoken.dto.response;

import java.time.LocalDateTime;

/** 토큰 인증 조회 행. 해시는 포함하지 않는다(조회 키로만 쓴다). */
public record ApiTokenVerifyInternalResponse(
        Long id,
        String name,
        String organization,
        String scopes,
        String status,
        LocalDateTime expiresAt) {
}
