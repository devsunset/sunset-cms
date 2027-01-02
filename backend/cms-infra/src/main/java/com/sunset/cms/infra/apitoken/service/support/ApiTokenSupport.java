package com.sunset.cms.infra.apitoken.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * API 토큰 발급·해시·권한 범위 규칙. 평문 토큰은 발급 시 한 번만 노출하고
 * DB에는 SHA-256 해시만 저장하므로, 유출된 DB만으로는 토큰을 복원할 수 없다.
 */
@Component
public class ApiTokenSupport {

    public static final String SCOPE_CONTENTS_READ = "CONTENTS_READ";
    public static final String SCOPE_HEADLESS_READ = "HEADLESS_READ";
    public static final Set<String> KNOWN_SCOPES = Set.of(SCOPE_CONTENTS_READ, SCOPE_HEADLESS_READ);
    public static final String TOKEN_PREFIX = "sunset_";
    public static final int MAX_EXPIRY_DAYS = 730;

    private final SecureRandom secureRandom = new SecureRandom();

    /** 추측 불가능한 평문 토큰을 만든다(32바이트 난수, base64url). */
    public String generatePlainToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return TOKEN_PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** 목록에서 토큰을 식별할 접두사(평문 앞 15자). 인증에는 쓰지 않는다. */
    public String prefixOf(String plainToken) {
        return plainToken.substring(0, Math.min(15, plainToken.length()));
    }

    /** 평문 토큰의 SHA-256 해시(hex). DB 저장·조회 키로 쓴다. */
    public String hash(String plainToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(plainToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    /** 신청·발급 입력의 권한 범위를 검증하고 CSV로 정규화한다. 비어 있으면 기본 범위를 쓴다. */
    public String normalizeScopes(List<String> rawScopes) {
        List<String> normalized = new ArrayList<>();
        if (rawScopes != null) {
            for (String raw : rawScopes) {
                if (raw == null || raw.isBlank()) {
                    continue;
                }
                String scope = raw.trim().toUpperCase(Locale.ROOT);
                if (!KNOWN_SCOPES.contains(scope)) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT,
                            "알 수 없는 API 권한 범위입니다: " + raw.trim());
                }
                if (!normalized.contains(scope)) {
                    normalized.add(scope);
                }
            }
        }
        if (normalized.isEmpty()) {
            normalized.add(SCOPE_CONTENTS_READ);
        }
        return String.join(",", normalized);
    }

    public List<String> parseScopes(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        List<String> scopes = new ArrayList<>();
        for (String part : csv.split(",")) {
            String scope = part.trim().toUpperCase(Locale.ROOT);
            if (!scope.isEmpty()) {
                scopes.add(scope);
            }
        }
        return scopes;
    }

    public boolean hasScope(String csv, String requiredScope) {
        return parseScopes(csv).contains(requiredScope);
    }

    /** 만료 일수를 검증한다. 무기한 토큰은 발급하지 않는다. */
    public int normalizeExpiryDays(Integer rawDays, int defaultDays) {
        int days = rawDays == null ? defaultDays : rawDays;
        if (days < 1 || days > MAX_EXPIRY_DAYS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "토큰 만료 기간은 1일에서 " + MAX_EXPIRY_DAYS + "일 사이여야 합니다.");
        }
        return days;
    }
}
