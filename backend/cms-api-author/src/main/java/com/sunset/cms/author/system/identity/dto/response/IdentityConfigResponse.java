package com.sunset.cms.author.system.identity.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * SSO·SCIM 설정 화면 응답. 비밀값 원문·암호문·토큰 해시는 포함하지 않고
 * 설정 여부(boolean)만 알려준다.
 */
public record IdentityConfigResponse(
        boolean ssoEnabled,
        String displayName,
        String issuer,
        String clientId,
        boolean clientSecretConfigured,
        String scopes,
        String usernameClaim,
        String emailClaim,
        String nameClaim,
        String groupsClaim,
        Map<String, Object> roleMapping,
        String defaultRole,
        boolean jitProvisioning,
        boolean scimEnabled,
        boolean scimTokenConfigured,
        OffsetDateTime scimTokenCreatedAt,
        boolean secretEncryptionConfigured,
        String redirectUri,
        String scimBasePath,
        String updatedBy,
        OffsetDateTime updatedAt) {

    /** 내부 행을 화면 응답으로 변환한다. */
    public static IdentityConfigResponse from(
            IdentityConfigInternalResponse row,
            boolean secretEncryptionConfigured,
            String redirectUri,
            String scimBasePath) {
        return new IdentityConfigResponse(
                Boolean.TRUE.equals(row.ssoEnabled()),
                row.displayName(),
                row.issuer(),
                row.clientId(),
                row.clientSecretEncrypted() != null && !row.clientSecretEncrypted().isBlank(),
                row.scopes(),
                row.usernameClaim(),
                row.emailClaim(),
                row.nameClaim(),
                row.groupsClaim(),
                row.roleMapping() == null ? Map.of() : row.roleMapping(),
                row.defaultRole(),
                Boolean.TRUE.equals(row.jitProvisioning()),
                Boolean.TRUE.equals(row.scimEnabled()),
                row.scimTokenHash() != null && !row.scimTokenHash().isBlank(),
                row.scimTokenCreatedAt(),
                secretEncryptionConfigured,
                redirectUri,
                scimBasePath,
                row.updatedBy(),
                row.updatedAt());
    }
}
