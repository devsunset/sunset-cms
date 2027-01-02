package com.sunset.cms.author.system.identity.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.author.auth.service.AuthService;
import com.sunset.cms.author.system.identity.dto.request.IdentityUserWriteInternalRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityUserInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.SsoStatusResponse;
import com.sunset.cms.author.system.identity.mapper.IdentityMapper;
import com.sunset.cms.author.system.identity.service.support.OidcClientSupport;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.security.SecretCipher;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * OIDC SSO 로그인 흐름. 설정이 꺼져 있으면 상태 조회 외 모든 경로가 거부된다.
 *
 * <p>콜백에서 사용자를 확정하면 일회용 티켓(60초)을 발급해 프론트 로그인 완료 화면으로
 * 넘기고, 프론트가 티켓을 세션으로 교환한다. 백엔드 세션 쿠키를 URL에 싣지 않기 위한 구조다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class OidcSsoService {

    private static final String SESSION_STATE = "cms.sso.state";
    private static final String SESSION_NONCE = "cms.sso.nonce";
    private static final String SESSION_VERIFIER = "cms.sso.codeVerifier";
    private static final List<String> ROLE_PRIORITY =
            List.of("SUPER_ADMIN", "EDITOR", "REVIEWER", "AUTHOR", "VIEWER");

    private final IdentityMapper identityMapper;
    private final AuthMapper authMapper;
    private final OidcClientSupport oidcClient;
    private final SecretCipher secretCipher;
    private final PasswordEncoder passwordEncoder;
    private final RoleHierarchy roleHierarchy;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${cms.auth.sso.redirect-uri:${CMS_SSO_REDIRECT_URI:}}")
    private String configuredRedirectUri;

    @Value("${cms.auth.sso.frontend-url:${CMS_SSO_FRONTEND_URL:http://localhost:3001}}")
    private String frontendUrl;

    /** 로그인 화면용 공개 상태. 꺼져 있으면 버튼을 숨긴다. */
    @Transactional(readOnly = true)
    public SsoStatusResponse status() {
        IdentityConfigInternalResponse config = identityMapper.selectConfig();
        boolean enabled = config != null && Boolean.TRUE.equals(config.ssoEnabled());
        return new SsoStatusResponse(
                enabled,
                enabled ? config.displayName() : null,
                enabled ? "/api/auth/sso/login" : null);
    }

    /** IdP 인가 화면으로 보낼 URL을 만들고 state·nonce·PKCE 검증값을 세션에 보관한다. */
    @Transactional(readOnly = true)
    public String startLogin(HttpServletRequest request) {
        IdentityConfigInternalResponse config = requireEnabledConfig();
        OidcClientSupport.Discovery discovery = discover(config);
        String state = randomToken();
        String nonce = randomToken();
        String verifier = randomToken() + randomToken();
        HttpSession session = request.getSession(true);
        session.setAttribute(SESSION_STATE, state);
        session.setAttribute(SESSION_NONCE, nonce);
        session.setAttribute(SESSION_VERIFIER, verifier);
        return oidcClient.buildAuthorizationUrl(
                discovery,
                config.clientId(),
                redirectUri(request),
                config.scopes(),
                state,
                nonce,
                codeChallenge(verifier));
    }

    /**
     * IdP 콜백 처리. 성공하면 프론트 로그인 완료 화면 URL(일회용 티켓 포함)을 반환한다.
     * 실패 사유는 프론트 로그인 화면에 표시할 수 있게 예외 메시지로 전달한다.
     */
    @Transactional
    public String handleCallback(
            HttpServletRequest request, String code, String state, String error) {
        if (error != null && !error.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "IdP 로그인이 취소됐거나 거부됐습니다: " + error);
        }
        HttpSession session = request.getSession(false);
        String expectedState = sessionText(session, SESSION_STATE);
        String nonce = sessionText(session, SESSION_NONCE);
        String verifier = sessionText(session, SESSION_VERIFIER);
        if (session != null) {
            session.removeAttribute(SESSION_STATE);
            session.removeAttribute(SESSION_NONCE);
            session.removeAttribute(SESSION_VERIFIER);
        }
        if (code == null || code.isBlank() || expectedState == null
                || !SecretCipher.constantTimeEquals(expectedState, state == null ? "" : state)) {
            throw new BusinessException(
                    ErrorCode.UNAUTHORIZED, "SSO 로그인 요청이 만료됐거나 state가 일치하지 않습니다. 다시 시도하세요.");
        }
        IdentityConfigInternalResponse config = requireEnabledConfig();
        Map<String, Object> claims;
        try {
            claims =
                    oidcClient.exchangeCodeAndVerify(
                            discover(config),
                            config.clientId(),
                            secretCipher.decrypt(config.clientSecretEncrypted()),
                            redirectUri(request),
                            code,
                            verifier,
                            nonce)
                            .values();
        } catch (IllegalStateException e) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, e.getMessage());
        }
        String userId = resolveUser(config, claims);
        identityMapper.deleteExpiredLoginTickets();
        String ticket = randomToken() + randomToken();
        identityMapper.insertLoginTicket(
                SecretCipher.sha256Hex(ticket), userId, OffsetDateTime.now().plusSeconds(60));
        return trimTrailingSlash(frontendUrl) + "/login/sso?ticket=" + ticket;
    }

    /** 프론트 로그인 실패 화면 URL. 사유는 쿼리로 넘기되 길이를 제한한다. */
    public String failureRedirectUrl(String message) {
        String safe = message == null ? "SSO 로그인에 실패했습니다." : message;
        if (safe.length() > 300) {
            safe = safe.substring(0, 300);
        }
        return trimTrailingSlash(frontendUrl)
                + "/login?ssoError="
                + java.net.URLEncoder.encode(safe, StandardCharsets.UTF_8);
    }

    /**
     * 일회용 티켓을 인증 객체로 교환한다. 티켓은 원자적으로 소비돼 재사용할 수 없고,
     * 계정 상태·사용 기간을 다시 확인한다.
     */
    @Transactional
    public Authentication exchangeTicket(String ticket) {
        String userId = identityMapper.consumeLoginTicket(SecretCipher.sha256Hex(ticket.trim()));
        if (userId == null) {
            throw new BusinessException(
                    ErrorCode.UNAUTHORIZED, "SSO 로그인 티켓이 만료됐거나 이미 사용됐습니다. 다시 로그인하세요.");
        }
        AuthService.UserEntity user = authMapper.selectByUserId(userId);
        if (user == null || !"ACTIVE".equals(user.accountStatus())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "비활성화된 계정입니다.");
        }
        OffsetDateTime now = OffsetDateTime.now();
        if (now.isBefore(user.validFrom()) || now.isAfter(user.validUntil())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "계정 사용 가능 기간이 아닙니다.");
        }
        authMapper.updateLastLoginAt(user.userId());
        String role = user.roleName() == null || user.roleName().isBlank() ? "VIEWER" : user.roleName();
        String authorityRole = role.startsWith("ROLE_") ? role : "ROLE_" + role;
        UserPrincipal principal =
                new UserPrincipal(
                        user.userId(),
                        user.displayName(),
                        authorityRole,
                        user.roleId(),
                        Boolean.TRUE.equals(user.mustChangePassword()));
        return new UsernamePasswordAuthenticationToken(
                principal,
                null,
                roleHierarchy.getReachableGrantedAuthorities(
                        List.of(new SimpleGrantedAuthority(authorityRole))));
    }

    /** IdP에 등록할 콜백 주소. 설정값이 있으면 그 값을, 없으면 요청 호스트 기준으로 만든다. */
    public String redirectUri(HttpServletRequest request) {
        if (configuredRedirectUri != null && !configuredRedirectUri.isBlank()) {
            return configuredRedirectUri.trim();
        }
        String scheme = firstHeader(request, "X-Forwarded-Proto", request.getScheme());
        String host = firstHeader(request, "X-Forwarded-Host", request.getHeader("Host"));
        if (host == null || host.isBlank()) {
            host = request.getServerName() + ":" + request.getServerPort();
        }
        return scheme + "://" + host + "/api/auth/sso/callback";
    }

    private IdentityConfigInternalResponse requireEnabledConfig() {
        IdentityConfigInternalResponse config = identityMapper.selectConfig();
        if (config == null || !Boolean.TRUE.equals(config.ssoEnabled())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "SSO 로그인이 설정되지 않았습니다.");
        }
        return config;
    }

    private OidcClientSupport.Discovery discover(IdentityConfigInternalResponse config) {
        try {
            return oidcClient.discover(config.issuer());
        } catch (IllegalStateException e) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, e.getMessage());
        }
    }

    private String resolveUser(IdentityConfigInternalResponse config, Map<String, Object> claims) {
        String subject = textClaim(claims, "sub");
        String email = textClaim(claims, config.emailClaim());
        String displayName = textClaim(claims, config.nameClaim());
        String mappedRole = mappedRole(config, claims);
        String linkedUserId = identityMapper.selectUserIdBySubject(subject);
        if (linkedUserId != null) {
            IdentityUserInternalResponse user = identityMapper.selectUserById(linkedUserId);
            if (user == null) {
                throw new BusinessException(ErrorCode.UNAUTHORIZED, "연결된 계정이 삭제됐습니다. 관리자에게 문의하세요.");
            }
            syncExistingUser(user, displayName, email, mappedRole);
            identityMapper.touchIdentityLinkLogin(subject);
            return linkedUserId;
        }
        if (email != null) {
            IdentityUserInternalResponse byEmail = identityMapper.selectUserByEmail(email);
            if (byEmail != null) {
                identityMapper.upsertIdentityLink(byEmail.userId(), subject, email);
                syncExistingUser(byEmail, displayName, email, mappedRole);
                return byEmail.userId();
            }
        }
        if (!Boolean.TRUE.equals(config.jitProvisioning())) {
            throw new BusinessException(
                    ErrorCode.UNAUTHORIZED,
                    "등록되지 않은 사용자입니다. 관리자에게 계정 생성 또는 자동 생성(JIT) 활성화를 요청하세요.");
        }
        String userId = uniqueUserId(config, claims, email, subject);
        String role = mappedRole != null ? mappedRole : config.defaultRole();
        identityMapper.insertUser(
                new IdentityUserWriteInternalRequest(
                        userId,
                        displayName != null ? displayName : userId,
                        email,
                        passwordEncoder.encode(randomToken() + randomToken()),
                        role,
                        "ACTIVE",
                        subject,
                        "SSO",
                        null));
        identityMapper.upsertIdentityLink(userId, subject, email);
        log.info("[SSO] JIT 계정 생성 userId={} role={}", userId, role);
        return userId;
    }

    private void syncExistingUser(
            IdentityUserInternalResponse user, String displayName, String email, String mappedRole) {
        if (!"ACTIVE".equals(user.accountStatus())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "비활성화된 계정입니다.");
        }
        // 그룹 매핑이 맞을 때만 역할을 동기화한다. 매핑이 없으면 관리자가 정한 역할을 유지한다.
        identityMapper.updateUserProfile(
                new IdentityUserWriteInternalRequest(
                        user.userId(),
                        displayName,
                        email,
                        null,
                        mappedRole,
                        null,
                        null,
                        null,
                        null));
    }

    private String mappedRole(IdentityConfigInternalResponse config, Map<String, Object> claims) {
        Object groups = claims.get(config.groupsClaim());
        if (!(groups instanceof List<?> list) || config.roleMapping() == null) {
            return null;
        }
        String best = null;
        for (Object group : list) {
            Object role = config.roleMapping().get(String.valueOf(group));
            if (role == null) {
                continue;
            }
            String roleId = String.valueOf(role);
            if (best == null || ROLE_PRIORITY.indexOf(roleId) < ROLE_PRIORITY.indexOf(best)) {
                best = roleId;
            }
        }
        return best;
    }

    private String uniqueUserId(
            IdentityConfigInternalResponse config,
            Map<String, Object> claims,
            String email,
            String subject) {
        String candidate = textClaim(claims, config.usernameClaim());
        if (candidate == null && email != null && email.contains("@")) {
            candidate = email.substring(0, email.indexOf('@'));
        }
        String base = sanitizeUserId(candidate);
        if (base.isEmpty()) {
            base = "sso-" + SecretCipher.sha256Hex(subject).substring(0, 12);
        }
        String userId = base;
        int suffix = 2;
        while (identityMapper.selectUserById(userId) != null) {
            userId = base + "-" + suffix;
            suffix++;
        }
        return userId.length() > 50 ? userId.substring(0, 50) : userId;
    }

    static String sanitizeUserId(String raw) {
        if (raw == null) {
            return "";
        }
        String cleaned =
                raw.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9._-]", "-")
                        .replaceAll("-{2,}", "-")
                        .replaceAll("^-+|-+$", "");
        return cleaned.length() > 40 ? cleaned.substring(0, 40) : cleaned;
    }

    private static String textClaim(Map<String, Object> claims, String claimName) {
        if (claimName == null) {
            return null;
        }
        Object value = claims.get(claimName);
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return text.isEmpty() ? null : text;
    }

    private String randomToken() {
        byte[] raw = new byte[32];
        secureRandom.nextBytes(raw);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }

    private static String codeChallenge(String verifier) {
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-256")
                            .digest(verifier.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    private static String sessionText(HttpSession session, String key) {
        if (session == null) {
            return null;
        }
        Object value = session.getAttribute(key);
        return value instanceof String text ? text : null;
    }

    private static String firstHeader(HttpServletRequest request, String name, String fallback) {
        String value = request.getHeader(name);
        if (value == null || value.isBlank()) {
            return fallback;
        }
        return value.split(",")[0].trim();
    }

    private static String trimTrailingSlash(String value) {
        String trimmed = value == null ? "" : value.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
