package com.sunset.cms.author.system.identity.service;

import com.sunset.cms.author.system.identity.dto.request.IdentityConfigUpdateRequest;
import com.sunset.cms.author.system.identity.dto.request.IdentityConfigWriteInternalRequest;
import com.sunset.cms.author.system.identity.dto.request.IdentityConnectionTestRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestResponse;
import com.sunset.cms.author.system.identity.dto.response.ScimTokenResponse;
import com.sunset.cms.author.system.identity.mapper.IdentityMapper;
import com.sunset.cms.author.system.identity.service.support.OidcConnectionTester;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.security.SecretCipher;
import com.sunset.cms.infra.security.UserPrincipal;
import java.net.URI;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * SSO·SCIM 설정 조회·저장과 SCIM 토큰 발급.
 *
 * <p>기본값은 비활성이며, 켤 때는 필수값(issuer·client_id·client secret)을 검증한다.
 * 비밀값은 {@link SecretCipher}로 암호화해 저장하고 응답에는 설정 여부만 내보낸다.</p>
 */
@Service
@RequiredArgsConstructor
public class IdentityConfigService {

    public static final String SCIM_BASE_PATH = "/scim/v2";

    private static final Set<String> KNOWN_ROLES =
            Set.of("SUPER_ADMIN", "EDITOR", "REVIEWER", "AUTHOR", "VIEWER");

    private final IdentityMapper identityMapper;
    private final SecretCipher secretCipher;
    private final OidcConnectionTester oidcConnectionTester;
    private final SecureRandom secureRandom = new SecureRandom();

    /** 설정 화면 조회. redirectUri는 IdP에 등록할 콜백 주소 안내용이다. */
    @Transactional(readOnly = true)
    public IdentityConfigResponse getConfig(String redirectUri) {
        return IdentityConfigResponse.from(
                mustFindConfig(), secretCipher.isConfigured(), redirectUri, SCIM_BASE_PATH);
    }

    /** 내부용 설정 행 조회(SSO·SCIM 동작 판정). */
    @Transactional(readOnly = true)
    public IdentityConfigInternalResponse currentConfig() {
        return mustFindConfig();
    }

    /** 설정 저장. 검증에 실패하면 아무것도 바꾸지 않는다. */
    @Transactional
    public IdentityConfigResponse updateConfig(
            IdentityConfigUpdateRequest request, String redirectUri, Authentication authentication) {
        IdentityConfigInternalResponse existing = mustFindConfig();
        String issuer = blankToNull(request.issuer());
        String clientId = blankToNull(request.clientId());
        String encryptedSecret = resolveSecret(request, existing);
        Map<String, Object> roleMapping = validateRoleMapping(request.roleMapping());
        validateDefaultRole(request.defaultRole());
        if (request.ssoEnabled()) {
            validateSsoReady(issuer, clientId, encryptedSecret);
        }
        identityMapper.updateConfig(
                new IdentityConfigWriteInternalRequest(
                        request.ssoEnabled(),
                        request.displayName().trim(),
                        issuer,
                        clientId,
                        encryptedSecret,
                        defaultIfBlank(request.scopes(), "openid profile email"),
                        defaultIfBlank(request.usernameClaim(), "preferred_username"),
                        defaultIfBlank(request.emailClaim(), "email"),
                        defaultIfBlank(request.nameClaim(), "name"),
                        defaultIfBlank(request.groupsClaim(), "groups"),
                        roleMapping,
                        request.defaultRole().trim(),
                        request.jitProvisioning(),
                        request.scimEnabled(),
                        actorUserId(authentication)));
        return getConfig(redirectUri);
    }

    /**
     * SSO 연결 테스트. 입력한 issuer가 있으면 저장 전 입력값을, 비어 있으면 저장된 issuer를
     * 테스트한다. 설정을 바꾸지 않으며 비밀값은 쓰지 않는다.
     */
    @Transactional(readOnly = true)
    public IdentityConnectionTestResponse testConnection(IdentityConnectionTestRequest request) {
        String issuer = request == null ? null : blankToNull(request.issuer());
        if (issuer == null) {
            issuer = mustFindConfig().issuer();
        }
        return oidcConnectionTester.test(issuer);
    }

    /**
     * SCIM Bearer 토큰을 새로 발급한다. 원문은 이 응답에서만 볼 수 있고
     * DB에는 SHA-256 해시만 남는다. 재발급하면 기존 토큰은 즉시 무효가 된다.
     */
    @Transactional
    public ScimTokenResponse issueScimToken(Authentication authentication) {
        byte[] raw = new byte[32];
        secureRandom.nextBytes(raw);
        String token = "scim_" + Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        identityMapper.updateScimTokenHash(SecretCipher.sha256Hex(token), actorUserId(authentication));
        return new ScimTokenResponse(token, SCIM_BASE_PATH);
    }

    private IdentityConfigInternalResponse mustFindConfig() {
        IdentityConfigInternalResponse config = identityMapper.selectConfig();
        if (config == null) {
            throw new BusinessException(
                    ErrorCode.INTERNAL_ERROR, "SSO·SCIM 설정 행이 없습니다. 마이그레이션 적용을 확인하세요.");
        }
        return config;
    }

    private String resolveSecret(
            IdentityConfigUpdateRequest request, IdentityConfigInternalResponse existing) {
        if (request.clearClientSecret()) {
            return null;
        }
        String plain = blankToNull(request.clientSecret());
        if (plain == null) {
            return existing.clientSecretEncrypted();
        }
        try {
            return secretCipher.encrypt(plain);
        } catch (IllegalStateException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, e.getMessage());
        }
    }

    private void validateSsoReady(String issuer, String clientId, String encryptedSecret) {
        if (issuer == null || clientId == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "SSO를 켜려면 issuer와 client_id가 필요합니다.");
        }
        URI uri;
        try {
            uri = URI.create(issuer);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "issuer URL 형식이 올바르지 않습니다.");
        }
        boolean https = "https".equalsIgnoreCase(uri.getScheme());
        boolean localHttp =
                "http".equalsIgnoreCase(uri.getScheme())
                        && uri.getHost() != null
                        && (uri.getHost().equals("localhost") || uri.getHost().equals("127.0.0.1"));
        if (!https && !localHttp) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "issuer는 https URL이어야 합니다(로컬 개발용 localhost만 http 허용).");
        }
        if (encryptedSecret == null || encryptedSecret.isBlank()) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "SSO를 켜려면 client secret이 필요합니다. CMS_SECRET_ENCRYPTION_KEY 설정 후 입력하세요.");
        }
    }

    private Map<String, Object> validateRoleMapping(Map<String, Object> raw) {
        Map<String, Object> cleaned = new LinkedHashMap<>();
        if (raw == null) {
            return cleaned;
        }
        raw.forEach(
                (group, role) -> {
                    String groupName = group == null ? "" : group.trim();
                    String roleId = role == null ? "" : String.valueOf(role).trim();
                    if (groupName.isEmpty() || roleId.isEmpty()) {
                        return;
                    }
                    if (!KNOWN_ROLES.contains(roleId)) {
                        throw new BusinessException(
                                ErrorCode.INVALID_INPUT,
                                "역할 매핑의 역할 코드가 올바르지 않습니다: " + roleId);
                    }
                    cleaned.put(groupName, roleId);
                });
        return cleaned;
    }

    private void validateDefaultRole(String defaultRole) {
        if (defaultRole == null || identityMapper.countRoleById(defaultRole.trim()) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "기본 역할이 존재하지 않습니다.");
        }
    }

    static String actorUserId(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal.userId();
        }
        return null;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String defaultIfBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
