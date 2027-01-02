package com.sunset.cms.author.system.identity.dto.response;

/** SCIM·SSO 프로비저닝 대상 사용자 조회 전용 모델. */
public record IdentityUserInternalResponse(
        String userId,
        String displayName,
        String email,
        String roleId,
        String accountStatus,
        String externalId,
        String identitySource) {}
