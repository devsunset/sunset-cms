package com.sunset.cms.author.system.identity.service.support;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * OIDC Authorization Code Flow 클라이언트(디스커버리, 토큰 교환, ID 토큰 서명 검증).
 *
 * <p>외부 라이브러리 없이 JDK 표준 기능만 쓴다. ID 토큰은 JWKS 공개키로 서명을 검증하고
 * iss·aud·exp·nonce를 모두 확인한 뒤에만 클레임을 돌려준다. 지원 서명 알고리즘은
 * RS256/384/512와 ES256/384이며 그 외(HS 계열 포함)는 거부한다.</p>
 */
@Component
@Slf4j
public class OidcClientSupport {

    /** 디스커버리 문서에서 쓰는 엔드포인트 묶음. */
    public record Discovery(
            String issuer,
            String authorizationEndpoint,
            String tokenEndpoint,
            String jwksUri,
            String userinfoEndpoint) {}

    /** 검증이 끝난 ID 토큰·userinfo 클레임 묶음. */
    public record Claims(Map<String, Object> values) {}

    private static final long DISCOVERY_CACHE_SECONDS = 600L;
    private static final long CLOCK_SKEW_SECONDS = 60L;

    private final HttpClient httpClient =
            HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .build();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, CachedDiscovery> discoveryCache = new ConcurrentHashMap<>();

    private record CachedDiscovery(Discovery discovery, Instant expiresAt) {}

    /** issuer의 디스커버리 문서를 읽는다(10분 캐시). issuer 불일치는 거부한다. */
    public Discovery discover(String issuer) {
        String normalized = trimTrailingSlash(issuer);
        CachedDiscovery cached = discoveryCache.get(normalized);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.discovery();
        }
        JsonNode doc = getJson(normalized + "/.well-known/openid-configuration", null);
        String docIssuer = trimTrailingSlash(doc.path("issuer").asText(""));
        if (!normalized.equals(docIssuer)) {
            throw new IllegalStateException(
                    "IdP 디스커버리 문서의 issuer가 설정과 다릅니다. issuer 설정을 확인하세요.");
        }
        Discovery discovery =
                new Discovery(
                        docIssuer,
                        requiredText(doc, "authorization_endpoint"),
                        requiredText(doc, "token_endpoint"),
                        requiredText(doc, "jwks_uri"),
                        textOrNull(doc, "userinfo_endpoint"));
        discoveryCache.put(
                normalized,
                new CachedDiscovery(discovery, Instant.now().plusSeconds(DISCOVERY_CACHE_SECONDS)));
        return discovery;
    }

    /** 인가 엔드포인트로 보낼 URL을 만든다(PKCE S256 포함). */
    public String buildAuthorizationUrl(
            Discovery discovery,
            String clientId,
            String redirectUri,
            String scopes,
            String state,
            String nonce,
            String codeChallenge) {
        StringBuilder url = new StringBuilder(discovery.authorizationEndpoint());
        url.append(discovery.authorizationEndpoint().contains("?") ? '&' : '?');
        url.append("response_type=code");
        appendParam(url, "client_id", clientId);
        appendParam(url, "redirect_uri", redirectUri);
        appendParam(url, "scope", scopes);
        appendParam(url, "state", state);
        appendParam(url, "nonce", nonce);
        appendParam(url, "code_challenge", codeChallenge);
        appendParam(url, "code_challenge_method", "S256");
        return url.toString();
    }

    /**
     * 인가 코드를 토큰으로 교환하고 ID 토큰을 검증해 클레임을 반환한다.
     * userinfo 엔드포인트가 있으면 클레임을 병합하되 sub가 다르면 거부한다.
     */
    public Claims exchangeCodeAndVerify(
            Discovery discovery,
            String clientId,
            String clientSecret,
            String redirectUri,
            String code,
            String codeVerifier,
            String expectedNonce) {
        Map<String, String> form = new HashMap<>();
        form.put("grant_type", "authorization_code");
        form.put("code", code);
        form.put("redirect_uri", redirectUri);
        form.put("client_id", clientId);
        form.put("code_verifier", codeVerifier);
        if (clientSecret != null && !clientSecret.isBlank()) {
            form.put("client_secret", clientSecret);
        }
        JsonNode tokenResponse = postForm(discovery.tokenEndpoint(), form);
        String idToken = tokenResponse.path("id_token").asText("");
        if (idToken.isBlank()) {
            throw new IllegalStateException("IdP 토큰 응답에 id_token이 없습니다. scope에 openid가 있는지 확인하세요.");
        }
        Map<String, Object> claims = new HashMap<>(
                verifyIdToken(discovery, clientId, idToken, expectedNonce).values());
        String accessToken = tokenResponse.path("access_token").asText("");
        if (discovery.userinfoEndpoint() != null && !accessToken.isBlank()) {
            try {
                JsonNode userinfo = getJson(discovery.userinfoEndpoint(), accessToken);
                String userinfoSub = userinfo.path("sub").asText("");
                if (!userinfoSub.isBlank() && !userinfoSub.equals(claims.get("sub"))) {
                    throw new IllegalStateException("userinfo의 sub가 ID 토큰과 다릅니다.");
                }
                userinfo.properties().forEach(entry -> claims.putIfAbsent(entry.getKey(), toJava(entry.getValue())));
            } catch (IllegalStateException e) {
                // userinfo는 보조 정보다. sub 불일치만 치명적이고 조회 실패는 ID 토큰 클레임으로 진행한다.
                if (e.getMessage() != null && e.getMessage().contains("sub")) {
                    throw e;
                }
                log.warn("[SSO] userinfo 조회 실패, ID 토큰 클레임만 사용합니다: {}", e.getMessage());
            }
        }
        return new Claims(claims);
    }

    /** ID 토큰 서명·클레임을 검증한다. 검증 실패 시 사유를 담은 예외를 던진다. */
    public Claims verifyIdToken(
            Discovery discovery, String clientId, String idToken, String expectedNonce) {
        String[] parts = idToken.split("\\.");
        if (parts.length != 3) {
            throw new IllegalStateException("ID 토큰 형식이 올바르지 않습니다.");
        }
        JsonNode header = decodeJsonPart(parts[0]);
        JsonNode payload = decodeJsonPart(parts[1]);
        String algorithm = header.path("alg").asText("");
        String keyId = header.path("kid").asText("");
        PublicKey key = findJwksKey(discovery.jwksUri(), keyId, algorithm);
        byte[] signed = (parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII);
        byte[] signatureBytes = Base64.getUrlDecoder().decode(parts[2]);
        if (!verifySignature(algorithm, key, signed, signatureBytes)) {
            throw new IllegalStateException("ID 토큰 서명 검증에 실패했습니다.");
        }
        if (!discovery.issuer().equals(trimTrailingSlash(payload.path("iss").asText("")))) {
            throw new IllegalStateException("ID 토큰 issuer가 설정과 다릅니다.");
        }
        if (!audienceMatches(payload.path("aud"), clientId)) {
            throw new IllegalStateException("ID 토큰 audience가 client_id와 다릅니다.");
        }
        long now = Instant.now().getEpochSecond();
        long expiresAt = payload.path("exp").asLong(0L);
        if (expiresAt <= 0 || now > expiresAt + CLOCK_SKEW_SECONDS) {
            throw new IllegalStateException("ID 토큰이 만료됐습니다. 다시 로그인하세요.");
        }
        long issuedAt = payload.path("iat").asLong(0L);
        if (issuedAt > now + CLOCK_SKEW_SECONDS) {
            throw new IllegalStateException("ID 토큰 발급 시각이 미래입니다. 서버 시계를 확인하세요.");
        }
        if (expectedNonce != null
                && !expectedNonce.equals(payload.path("nonce").asText(""))) {
            throw new IllegalStateException("ID 토큰 nonce가 일치하지 않습니다.");
        }
        if (payload.path("sub").asText("").isBlank()) {
            throw new IllegalStateException("ID 토큰에 sub 클레임이 없습니다.");
        }
        Map<String, Object> claims = new HashMap<>();
        payload.properties().forEach(entry -> claims.put(entry.getKey(), toJava(entry.getValue())));
        return new Claims(claims);
    }

    private PublicKey findJwksKey(String jwksUri, String keyId, String algorithm) {
        JsonNode jwks = getJson(jwksUri, null);
        for (JsonNode jwk : jwks.path("keys")) {
            if (!keyId.isBlank() && !keyId.equals(jwk.path("kid").asText(""))) {
                continue;
            }
            String keyType = jwk.path("kty").asText("");
            try {
                if ("RSA".equals(keyType)) {
                    BigInteger modulus = new BigInteger(1, decodeUrl(jwk.path("n").asText("")));
                    BigInteger exponent = new BigInteger(1, decodeUrl(jwk.path("e").asText("")));
                    return KeyFactory.getInstance("RSA")
                            .generatePublic(new RSAPublicKeySpec(modulus, exponent));
                }
                if ("EC".equals(keyType)) {
                    String curve = jwk.path("crv").asText("");
                    String jcaCurve =
                            switch (curve) {
                                case "P-256" -> "secp256r1";
                                case "P-384" -> "secp384r1";
                                case "P-521" -> "secp521r1";
                                default -> throw new IllegalStateException("지원하지 않는 EC 곡선입니다: " + curve);
                            };
                    java.security.AlgorithmParameters parameters =
                            java.security.AlgorithmParameters.getInstance("EC");
                    parameters.init(new ECGenParameterSpec(jcaCurve));
                    ECParameterSpec spec = parameters.getParameterSpec(ECParameterSpec.class);
                    ECPoint point =
                            new ECPoint(
                                    new BigInteger(1, decodeUrl(jwk.path("x").asText(""))),
                                    new BigInteger(1, decodeUrl(jwk.path("y").asText(""))));
                    return KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(point, spec));
                }
            } catch (GeneralSecurityException e) {
                throw new IllegalStateException("IdP 공개키 해석에 실패했습니다.", e);
            }
        }
        throw new IllegalStateException(
                "IdP JWKS에서 서명 키를 찾을 수 없습니다(kid=" + keyId + ", alg=" + algorithm + ").");
    }

    private static boolean verifySignature(
            String algorithm, PublicKey key, byte[] signed, byte[] signatureBytes) {
        String jcaAlgorithm =
                switch (algorithm) {
                    case "RS256" -> "SHA256withRSA";
                    case "RS384" -> "SHA384withRSA";
                    case "RS512" -> "SHA512withRSA";
                    case "ES256" -> "SHA256withECDSA";
                    case "ES384" -> "SHA384withECDSA";
                    default -> throw new IllegalStateException(
                            "지원하지 않는 ID 토큰 서명 알고리즘입니다: " + algorithm);
                };
        if (jcaAlgorithm.endsWith("RSA") && !(key instanceof RSAPublicKey)) {
            throw new IllegalStateException("ID 토큰 서명 키 종류가 알고리즘과 맞지 않습니다.");
        }
        if (jcaAlgorithm.endsWith("ECDSA") && !(key instanceof ECPublicKey)) {
            throw new IllegalStateException("ID 토큰 서명 키 종류가 알고리즘과 맞지 않습니다.");
        }
        try {
            Signature verifier = Signature.getInstance(jcaAlgorithm);
            verifier.initVerify(key);
            verifier.update(signed);
            byte[] toVerify =
                    jcaAlgorithm.endsWith("ECDSA") ? joseToDerSignature(signatureBytes) : signatureBytes;
            return verifier.verify(toVerify);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("ID 토큰 서명 검증 중 오류가 발생했습니다.", e);
        }
    }

    /** JOSE ECDSA 서명(r||s 고정 길이)을 JCA가 받는 DER 인코딩으로 바꾼다. */
    static byte[] joseToDerSignature(byte[] jose) {
        if (jose.length % 2 != 0) {
            throw new IllegalStateException("ECDSA 서명 길이가 올바르지 않습니다.");
        }
        int half = jose.length / 2;
        byte[] r = derInteger(jose, 0, half);
        byte[] s = derInteger(jose, half, half);
        byte[] der = new byte[2 + r.length + s.length];
        der[0] = 0x30;
        der[1] = (byte) (r.length + s.length);
        System.arraycopy(r, 0, der, 2, r.length);
        System.arraycopy(s, 0, der, 2 + r.length, s.length);
        return der;
    }

    private static byte[] derInteger(byte[] source, int offset, int length) {
        int start = offset;
        while (start < offset + length - 1 && source[start] == 0) {
            start++;
        }
        int valueLength = offset + length - start;
        boolean needsPad = (source[start] & 0x80) != 0;
        byte[] out = new byte[2 + valueLength + (needsPad ? 1 : 0)];
        out[0] = 0x02;
        out[1] = (byte) (valueLength + (needsPad ? 1 : 0));
        System.arraycopy(source, start, out, needsPad ? 3 : 2, valueLength);
        return out;
    }

    private JsonNode getJson(String url, String bearerToken) {
        HttpRequest.Builder builder =
                HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("Accept", "application/json")
                        .GET();
        if (bearerToken != null) {
            builder.header("Authorization", "Bearer " + bearerToken);
        }
        return sendJson(builder.build(), url);
    }

    private JsonNode postForm(String url, Map<String, String> form) {
        StringBuilder body = new StringBuilder();
        form.forEach(
                (key, value) -> {
                    if (!body.isEmpty()) {
                        body.append('&');
                    }
                    body.append(URLEncoder.encode(key, StandardCharsets.UTF_8))
                            .append('=')
                            .append(URLEncoder.encode(value, StandardCharsets.UTF_8));
                });
        HttpRequest request =
                HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("Content-Type", "application/x-www-form-urlencoded")
                        .header("Accept", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                        .build();
        return sendJson(request, url);
    }

    private JsonNode sendJson(HttpRequest request, String url) {
        try {
            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException(
                        "IdP 요청이 실패했습니다(HTTP " + response.statusCode() + "): " + url);
            }
            return objectMapper.readTree(response.body());
        } catch (IOException e) {
            throw new IllegalStateException("IdP 연결에 실패했습니다: " + url + " (" + e.getMessage() + ")", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("IdP 요청이 중단됐습니다.", e);
        }
    }

    private JsonNode decodeJsonPart(String part) {
        try {
            return objectMapper.readTree(Base64.getUrlDecoder().decode(part));
        } catch (IOException | IllegalArgumentException e) {
            throw new IllegalStateException("ID 토큰 해석에 실패했습니다.", e);
        }
    }

    private static boolean audienceMatches(JsonNode audience, String clientId) {
        if (audience.isTextual()) {
            return clientId.equals(audience.asText());
        }
        if (audience.isArray()) {
            for (JsonNode item : audience) {
                if (clientId.equals(item.asText())) {
                    return true;
                }
            }
        }
        return false;
    }

    private static Object toJava(JsonNode node) {
        if (node.isTextual()) {
            return node.asText();
        }
        if (node.isBoolean()) {
            return node.asBoolean();
        }
        if (node.isNumber()) {
            return node.numberValue();
        }
        if (node.isArray()) {
            java.util.List<Object> list = new java.util.ArrayList<>();
            node.forEach(item -> list.add(toJava(item)));
            return list;
        }
        return node.toString();
    }

    private static byte[] decodeUrl(String value) {
        return Base64.getUrlDecoder().decode(value);
    }

    private static String requiredText(JsonNode doc, String field) {
        String value = doc.path(field).asText("");
        if (value.isBlank()) {
            throw new IllegalStateException("IdP 디스커버리 문서에 " + field + "가 없습니다.");
        }
        return value;
    }

    private static String textOrNull(JsonNode doc, String field) {
        String value = doc.path(field).asText("");
        return value.isBlank() ? null : value;
    }

    private static void appendParam(StringBuilder url, String name, String value) {
        url.append('&').append(name).append('=')
                .append(URLEncoder.encode(value, StandardCharsets.UTF_8));
    }

    static String trimTrailingSlash(String value) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
