package com.sunset.cms.author.system.identity.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/** cms_identity_provider 단일 행 조회 전용 모델. 암호문·토큰 해시는 API 응답에 내보내지 않는다. */
public record IdentityConfigInternalResponse(
        boolean ssoEnabled,
        String displayName,
        String issuer,
        String clientId,
        String clientSecretEncrypted,
        String scopes,
        String usernameClaim,
        String emailClaim,
        String nameClaim,
        String groupsClaim,
        Map<String, Object> roleMapping,
        String defaultRole,
        boolean jitProvisioning,
        boolean scimEnabled,
        String scimTokenHash,
        OffsetDateTime scimTokenCreatedAt,
        String updatedBy,
        OffsetDateTime updatedAt) {}
