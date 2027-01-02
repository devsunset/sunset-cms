package com.sunset.cms.author.system.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;

/**
 * SSO·SCIM 설정 저장 요청.
 * clientSecret이 비어 있으면 기존 저장값을 유지하고, clearClientSecret이 true면 지운다.
 */
public record IdentityConfigUpdateRequest(
        boolean ssoEnabled,
        @NotBlank @Size(max = 100) String displayName,
        @Size(max = 500) String issuer,
        @Size(max = 255) String clientId,
        @Size(max = 1000) String clientSecret,
        boolean clearClientSecret,
        @Size(max = 500) String scopes,
        @Size(max = 100) String usernameClaim,
        @Size(max = 100) String emailClaim,
        @Size(max = 100) String nameClaim,
        @Size(max = 100) String groupsClaim,
        Map<String, Object> roleMapping,
        @NotBlank @Size(max = 50) String defaultRole,
        boolean jitProvisioning,
        boolean scimEnabled) {}
