package com.sunset.cms.author.system.identity.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 로컬 JWKS 서버로 ID 토큰 서명·클레임 검증을 확인한다(실 IdP 연동은 별도 검증 필요). */
class OidcClientSupportTest {

    private HttpServer server;
    private KeyPair keyPair;
    private OidcClientSupport.Discovery discovery;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keyPair = generator.generateKeyPair();
        RSAPublicKey publicKey = (RSAPublicKey) keyPair.getPublic();
        String jwks = "{\"keys\":[{\"kty\":\"RSA\",\"kid\":\"test-key\",\"n\":\""
                + base64Url(publicKey.getModulus()) + "\",\"e\":\""
                + base64Url(publicKey.getPublicExponent()) + "\"}]}";
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/jwks", exchange -> {
            byte[] body = jwks.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        discovery = new OidcClientSupport.Discovery(
                "https://idp.your-company.kr", base + "/authorize", base + "/token",
                base + "/jwks", null);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private String idToken(String nonce, long expiresAt, String audience) throws Exception {
        String header = base64Url("{\"alg\":\"RS256\",\"kid\":\"test-key\",\"typ\":\"JWT\"}");
        String payload = base64Url("{"
                + "\"iss\":\"https://idp.your-company.kr\","
                + "\"sub\":\"user-123\","
                + "\"aud\":\"" + audience + "\","
                + "\"exp\":" + expiresAt + ","
                + "\"iat\":" + Instant.now().getEpochSecond() + ","
                + "\"nonce\":\"" + nonce + "\","
                + "\"email\":\"hong@your-company.kr\","
                + "\"groups\":[\"cms-editors\"]}");
        String signed = header + "." + payload;
        Signature signer = Signature.getInstance("SHA256withRSA");
        signer.initSign(keyPair.getPrivate());
        signer.update(signed.getBytes(StandardCharsets.US_ASCII));
        return signed + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(signer.sign());
    }

    @Test
    void verifiesValidToken() throws Exception {
        String token = idToken("nonce-1", Instant.now().getEpochSecond() + 300, "sunset-cms");
        Map<String, Object> claims =
                new OidcClientSupport().verifyIdToken(discovery, "sunset-cms", token, "nonce-1").values();
        assertThat(claims).containsEntry("sub", "user-123")
                .containsEntry("email", "hong@your-company.kr");
    }

    @Test
    void rejectsWrongNonceExpiredAndWrongAudience() throws Exception {
        OidcClientSupport support = new OidcClientSupport();
        long future = Instant.now().getEpochSecond() + 300;
        assertThatThrownBy(() -> support.verifyIdToken(
                        discovery, "sunset-cms", idToken("other", future, "sunset-cms"), "nonce-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("nonce");
        assertThatThrownBy(() -> support.verifyIdToken(
                        discovery, "sunset-cms",
                        idToken("nonce-1", Instant.now().getEpochSecond() - 3600, "sunset-cms"), "nonce-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("만료");
        assertThatThrownBy(() -> support.verifyIdToken(
                        discovery, "sunset-cms", idToken("nonce-1", future, "other-client"), "nonce-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("audience");
    }

    @Test
    void rejectsTamperedPayload() throws Exception {
        String token = idToken("nonce-1", Instant.now().getEpochSecond() + 300, "sunset-cms");
        String[] parts = token.split("\\.");
        String tampered = parts[0] + "."
                + base64Url("{\"iss\":\"https://idp.your-company.kr\",\"sub\":\"admin\",\"aud\":\"sunset-cms\",\"exp\":9999999999,\"nonce\":\"nonce-1\"}")
                + "." + parts[2];
        assertThatThrownBy(() -> new OidcClientSupport()
                        .verifyIdToken(discovery, "sunset-cms", tampered, "nonce-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("서명");
    }

    private static String base64Url(String text) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(text.getBytes(StandardCharsets.UTF_8));
    }

    private static String base64Url(BigInteger value) {
        byte[] bytes = value.toByteArray();
        int offset = bytes.length > 1 && bytes[0] == 0 ? 1 : 0;
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(java.util.Arrays.copyOfRange(bytes, offset, bytes.length));
    }
}
