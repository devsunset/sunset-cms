package com.sunset.cms.author.system.apitoken.dto.request;

/** 토큰 회수 처리 내부 파라미터. */
public record ApiTokenRevokeInternalRequest(Long id, String revokedBy, String revokeReason) {
}
