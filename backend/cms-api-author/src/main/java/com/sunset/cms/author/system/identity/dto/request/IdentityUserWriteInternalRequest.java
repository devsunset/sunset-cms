package com.sunset.cms.author.system.identity.dto.request;

/** SCIM·SSO JIT 사용자 생성·갱신용 내부 파라미터. passwordHash는 로그인 불가 해시 또는 임시 해시다. */
public record IdentityUserWriteInternalRequest(
        String userId,
        String displayName,
        String email,
        String passwordHash,
        String roleId,
        String accountStatus,
        String externalId,
        String identitySource,
        String actorUserId) {}
