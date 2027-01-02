package com.sunset.cms.author.system.identity.dto.request;

import java.util.Map;

/** cms_identity_provider 갱신용 내부 파라미터. 비밀값은 암호문만 담는다. */
public record IdentityConfigWriteInternalRequest(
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
        String updatedBy) {}
