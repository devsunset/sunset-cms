package com.sunset.cms.author.system.identity.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestCheckResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestResponse;
import java.io.IOException;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.net.http.HttpTimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/**
 * SSO 연결 테스트의 항목별 판정과 SSRF 차단을 가짜 전송·해석으로 고정한다.
 * 실제 IdP 도달성은 운영 환경에서만 확인할 수 있다.
 */
class OidcConnectionTesterTest {

    private static final String ISSUER = "https://idp.your-company.kr/realms/cms";

    private static OidcConnectionTester tester(OidcConnectionTester.Transport transport) {
        return new OidcConnectionTester(
                transport,
                host -> new InetAddress[] {
                    InetAddress.getByAddress(host, new byte[] {93, (byte) 184, (byte) 216, 34})
                },
                5);
    }

    private static String discoveryDocument(String issuer) {
        return "{"
                + "\"issuer\":\"" + issuer + "\","
                + "\"authorization_endpoint\":\"https://idp.your-company.kr/realms/cms/protocol/openid-connect/auth\","
                + "\"token_endpoint\":\"https://idp.your-company.kr/realms/cms/protocol/openid-connect/token\","
                + "\"jwks_uri\":\"https://idp.your-company.kr/realms/cms/protocol/openid-connect/certs\","
                + "\"response_types_supported\":[\"code\",\"id_token\"],"
                + "\"id_token_signing_alg_values_supported\":[\"RS256\",\"ES256\"]"
                + "}";
    }

    private static IdentityConnectionTestCheckResponse check(
            IdentityConnectionTestResponse result, String code) {
        return result.checks().stream()
                .filter(item -> code.equals(item.code()))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void validDiscoveryDocumentPassesEveryCheck() {
        AtomicInteger calls = new AtomicInteger();
        IdentityConnectionTestResponse result = tester(uri -> {
                    calls.incrementAndGet();
                    assertThat(uri.toString())
                            .isEqualTo(ISSUER + "/.well-known/openid-configuration");
                    return new OidcConnectionTester.Response(
                            200, discoveryDocument(ISSUER), null, false);
                })
                .test(ISSUER + "/");

        assertThat(calls.get()).isEqualTo(1);
        assertThat(result.success()).isTrue();
        assertThat(result.issuer()).isEqualTo(ISSUER);
        assertThat(result.discoveryUrl())
                .isEqualTo(ISSUER + "/.well-known/openid-configuration");
        assertThat(result.checks()).hasSize(9);
        assertThat(result.checks())
                .allMatch(item -> OidcConnectionTester.PASS.equals(item.status()));
        assertThat(check(result, "JWKS_URI").detail()).contains("/certs");
        assertThat(check(result, "RESPONSE_TIME").detail()).endsWith("ms");
        assertThat(result.checkedAt()).isNotNull();
    }

    @Test
    void issuerMismatchAndMissingEndpointsFailPerItem() {
        String document = "{"
                + "\"issuer\":\"https://other.your-company.kr\","
                + "\"authorization_endpoint\":\"http://idp.your-company.kr/auth\","
                + "\"response_types_supported\":[\"id_token\"],"
                + "\"id_token_signing_alg_values_supported\":[\"HS256\"]"
                + "}";
        IdentityConnectionTestResponse result = tester(
                        uri -> new OidcConnectionTester.Response(200, document, null, false))
                .test(ISSUER);

        assertThat(result.success()).isFalse();
        assertThat(check(result, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.PASS);
        assertThat(check(result, "ISSUER_MATCH").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "ISSUER_MATCH").detail()).contains("https://other.your-company.kr");
        assertThat(check(result, "AUTHORIZATION_ENDPOINT").status())
                .isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "TOKEN_ENDPOINT").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "JWKS_URI").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "RESPONSE_TYPE").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "SIGNING_ALGORITHM").status())
                .isEqualTo(OidcConnectionTester.FAIL);
    }

    @Test
    void absentOptionalMetadataWarnsButStillSucceeds() {
        String document = "{"
                + "\"issuer\":\"" + ISSUER + "\","
                + "\"authorization_endpoint\":\"https://idp.your-company.kr/auth\","
                + "\"token_endpoint\":\"https://idp.your-company.kr/token\","
                + "\"jwks_uri\":\"https://idp.your-company.kr/certs\""
                + "}";
        IdentityConnectionTestResponse result = tester(
                        uri -> new OidcConnectionTester.Response(200, document, null, false))
                .test(ISSUER);

        assertThat(result.success()).isTrue();
        assertThat(check(result, "RESPONSE_TYPE").status()).isEqualTo(OidcConnectionTester.WARN);
        assertThat(check(result, "SIGNING_ALGORITHM").status())
                .isEqualTo(OidcConnectionTester.WARN);
    }

    @Test
    void privateAndLoopbackHostsAreBlockedWithoutRequest() {
        AtomicInteger calls = new AtomicInteger();
        OidcConnectionTester.Transport transport = uri -> {
            calls.incrementAndGet();
            return new OidcConnectionTester.Response(200, discoveryDocument(ISSUER), null, false);
        };

        IdentityConnectionTestResponse privateHost = new OidcConnectionTester(
                        transport,
                        host -> new InetAddress[] {InetAddress.getByAddress(host, new byte[] {10, 0, 0, 5})},
                        5)
                .test(ISSUER);
        assertThat(privateHost.success()).isFalse();
        assertThat(check(privateHost, "ISSUER_URL").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(privateHost, "ISSUER_URL").detail()).contains("내부 네트워크");
        assertThat(check(privateHost, "REACHABILITY").status())
                .isEqualTo(OidcConnectionTester.SKIP);

        IdentityConnectionTestResponse localhost = tester(transport).test("https://localhost:8443");
        assertThat(check(localhost, "ISSUER_URL").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(localhost, "ISSUER_URL").detail()).contains("localhost");

        IdentityConnectionTestResponse metadata = new OidcConnectionTester(
                        transport,
                        host -> new InetAddress[] {
                            InetAddress.getByAddress(
                                    host, new byte[] {(byte) 169, (byte) 254, (byte) 169, (byte) 254})
                        },
                        5)
                .test("https://metadata.your-company.kr");
        assertThat(check(metadata, "ISSUER_URL").status()).isEqualTo(OidcConnectionTester.FAIL);

        // 십진수 단일 표기(2130706433 = 127.0.0.1)도 해석 결과로 차단된다.
        IdentityConnectionTestResponse decimalIp = new OidcConnectionTester(
                        transport, InetAddress::getAllByName, 5)
                .test("https://2130706433");
        assertThat(check(decimalIp, "ISSUER_URL").status()).isEqualTo(OidcConnectionTester.FAIL);

        assertThat(calls.get()).isZero();
    }

    @Test
    void invalidIssuerFormsFailWithoutRequest() {
        AtomicInteger calls = new AtomicInteger();
        OidcConnectionTester tester = tester(uri -> {
            calls.incrementAndGet();
            return new OidcConnectionTester.Response(200, "{}", null, false);
        });

        for (String issuer : new String[] {
            "", "  ", "http://idp.your-company.kr", "https://user:pass@idp.your-company.kr",
            "https://idp.your-company.kr?x=1", "not a url"
        }) {
            IdentityConnectionTestResponse result = tester.test(issuer);
            assertThat(result.success()).as("issuer=%s", issuer).isFalse();
            assertThat(check(result, "ISSUER_URL").status())
                    .as("issuer=%s", issuer)
                    .isEqualTo(OidcConnectionTester.FAIL);
            assertThat(check(result, "REACHABILITY").status())
                    .as("issuer=%s", issuer)
                    .isEqualTo(OidcConnectionTester.SKIP);
        }
        assertThat(tester.test(null).success()).isFalse();
        assertThat(calls.get()).isZero();
    }

    @Test
    void dnsFailureIsReachabilityFailure() {
        IdentityConnectionTestResponse result = new OidcConnectionTester(
                        uri -> {
                            throw new AssertionError("요청하면 안 됩니다");
                        },
                        host -> {
                            throw new UnknownHostException(host);
                        },
                        5)
                .test(ISSUER);

        assertThat(result.success()).isFalse();
        assertThat(check(result, "ISSUER_URL").status()).isEqualTo(OidcConnectionTester.PASS);
        assertThat(check(result, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(result, "REACHABILITY").detail()).contains("DNS");
    }

    @Test
    void httpErrorsRedirectsAndNonJsonFailReachability() {
        IdentityConnectionTestResponse notFound = tester(
                        uri -> new OidcConnectionTester.Response(404, "not found", null, false))
                .test(ISSUER);
        assertThat(check(notFound, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(notFound, "REACHABILITY").detail()).contains("404");
        assertThat(check(notFound, "ISSUER_MATCH").status()).isEqualTo(OidcConnectionTester.SKIP);
        assertThat(check(notFound, "RESPONSE_TIME").status())
                .isEqualTo(OidcConnectionTester.PASS);

        IdentityConnectionTestResponse redirect = tester(uri -> new OidcConnectionTester.Response(
                        302, "", "https://elsewhere.your-company.kr/.well-known/openid-configuration", false))
                .test(ISSUER);
        assertThat(check(redirect, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(redirect, "REACHABILITY").detail()).contains("리다이렉트");

        IdentityConnectionTestResponse html = tester(
                        uri -> new OidcConnectionTester.Response(200, "<html></html>", null, false))
                .test(ISSUER);
        assertThat(check(html, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(html, "REACHABILITY").detail()).contains("JSON");

        IdentityConnectionTestResponse tooLarge = tester(
                        uri -> new OidcConnectionTester.Response(200, "", null, true))
                .test(ISSUER);
        assertThat(check(tooLarge, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(tooLarge, "REACHABILITY").detail()).contains("상한");
    }

    @Test
    void timeoutAndConnectionFailureAreReportedWithElapsedTime() {
        IdentityConnectionTestResponse timeout = tester(uri -> {
                    throw new HttpTimeoutException("timed out");
                })
                .test(ISSUER);
        assertThat(timeout.success()).isFalse();
        assertThat(check(timeout, "REACHABILITY").detail()).contains("시간 초과");
        assertThat(check(timeout, "RESPONSE_TIME").status())
                .isEqualTo(OidcConnectionTester.PASS);

        IdentityConnectionTestResponse refused = tester(uri -> {
                    throw new IOException("connection refused");
                })
                .test(ISSUER);
        assertThat(check(refused, "REACHABILITY").status()).isEqualTo(OidcConnectionTester.FAIL);
        assertThat(check(refused, "REACHABILITY").detail()).contains("IOException");
    }
}
