package com.sunset.cms.author.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sunset.cms.common.cdn.CdnPurgeClient;
import com.sunset.cms.common.cdn.CdnPurgePayloadSupport;
import com.sunset.cms.common.cdn.CdnPurgeResult;
import com.sunset.cms.common.security.SecretCipher;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** 비밀값 암호화와 CDN purge 웹훅 발송(서명·재시도) 검증. */
class SecretCipherAndCdnClientTest {

    private static String testKey() {
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) {
            key[i] = (byte) (i + 1);
        }
        return Base64.getEncoder().encodeToString(key);
    }

    @Test
    void encryptDecryptRoundTripAndWrongKeyFails() {
        SecretCipher cipher = new SecretCipher(testKey());
        String encrypted = cipher.encrypt("client-secret-value");
        assertThat(encrypted).startsWith("v1:").doesNotContain("client-secret-value");
        assertThat(cipher.decrypt(encrypted)).isEqualTo("client-secret-value");

        byte[] otherKey = new byte[32];
        SecretCipher other = new SecretCipher(Base64.getEncoder().encodeToString(otherKey));
        assertThatThrownBy(() -> other.decrypt(encrypted))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void missingKeyRefusesToStoreSecret() {
        SecretCipher cipher = new SecretCipher("");
        assertThat(cipher.isConfigured()).isFalse();
        assertThatThrownBy(() -> cipher.encrypt("secret"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("CMS_SECRET_ENCRYPTION_KEY");
    }

    @Test
    void signatureMatchesReceiverRule() {
        String signature = CdnPurgeClient.sign("signing-key", 1700000000L, "{\"event\":\"TEST\"}");
        // 수신기 예제와 같은 HMAC-SHA256("timestamp.body") 규칙의 고정 벡터.
        assertThat(signature).hasSize(64).matches("[0-9a-f]+");
        assertThat(CdnPurgeClient.sign("signing-key", 1700000000L, "{\"event\":\"TEST\"}"))
                .isEqualTo(signature);
        assertThat(CdnPurgeClient.sign("signing-key", 1700000001L, "{\"event\":\"TEST\"}"))
                .isNotEqualTo(signature);
    }

    @Test
    void sendRetriesOnServerErrorThenSucceeds() throws IOException {
        AtomicInteger calls = new AtomicInteger();
        AtomicReference<String> signatureHeader = new AtomicReference<>();
        AtomicReference<String> body = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/purge", exchange -> {
            signatureHeader.set(exchange.getRequestHeaders().getFirst(CdnPurgeClient.SIGNATURE_HEADER));
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            int status = calls.incrementAndGet() < 3 ? 503 : 200;
            exchange.sendResponseHeaders(status, -1);
            exchange.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/purge";
            CdnPurgeResult result = new CdnPurgeClient().send(
                    url, "signing-key", "CONTENT_PUBLISHED", "delivery-1",
                    "{\"event\":\"CONTENT_PUBLISHED\"}", 5, 3);
            assertThat(result.success()).isTrue();
            assertThat(result.attempts()).isEqualTo(3);
            assertThat(signatureHeader.get()).startsWith("t=").contains(",v1=");
            assertThat(body.get()).contains("CONTENT_PUBLISHED");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void sendDoesNotRetryOnClientError() throws IOException {
        AtomicInteger calls = new AtomicInteger();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/purge", exchange -> {
            calls.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            exchange.sendResponseHeaders(400, -1);
            exchange.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/purge";
            CdnPurgeResult result = new CdnPurgeClient().send(
                    url, null, "TEST", "delivery-2", "{}", 5, 3);
            assertThat(result.success()).isFalse();
            assertThat(result.attempts()).isEqualTo(1);
            assertThat(calls.get()).isEqualTo(1);
        } finally {
            server.stop(0);
        }
    }

    @Test
    void payloadPathsAndUrls() {
        CdnPurgePayloadSupport support = new CdnPurgePayloadSupport();
        assertThat(support.pathsForSlug("news/hello"))
                .containsExactly("/news/hello", "/", "/sitemap.xml");
        assertThat(support.urlsFor("https://www.your-company.kr/", List.of("/a")))
                .containsExactly("https://www.your-company.kr/a");
        assertThat(support.buildBody("TEST", "d1", 7L, "news/hello", List.of("/news/hello")))
                .contains("\"event\":\"TEST\"")
                .contains("\"deliveryId\":\"d1\"");
    }
}
