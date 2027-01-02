package com.sunset.cms.author.system.identity.service.support;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestCheckResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestResponse;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * SSO 연결 테스트: issuer의 OIDC 디스커버리 문서를 실제로 조회해 항목별로 검증한다.
 *
 * <p>검증 범위는 도달성과 설정 정합성(issuer 일치, 필수 엔드포인트, 응답 형식, 서명 알고리즘)까지다.
 * client_id·client secret 유효성이나 실제 로그인(인가 코드 교환)은 확인하지 않으며,
 * 비밀값은 요청에 싣지 않는다.</p>
 *
 * <p>운영자가 입력한 주소로 서버가 요청을 보내는 구조라 SSRF 방어가 필수다:
 * https만 허용하고, 호스트가 사설·루프백·링크로컬·멀티캐스트 주소로 풀리면 요청하지 않으며,
 * 리다이렉트는 따라가지 않는다. 응답 본문은 크기 상한을 두고 읽는다.
 * (DNS 응답이 검사와 실제 연결 사이에 바뀌는 재바인딩까지는 막지 못한다.
 * 외부 링크 검사의 {@code ExternalLinkChecker}와 같은 수준의 방어다.)</p>
 *
 * <p>예상 가능한 실패(형식 오류, 차단, 연결 실패, 문서 불일치)는 예외가 아니라
 * FAIL·SKIP 항목으로 반환해 화면이 항목별 결과를 그대로 보여줄 수 있게 한다.</p>
 */
@Component
public class OidcConnectionTester {

    public static final String PASS = "PASS";
    public static final String WARN = "WARN";
    public static final String FAIL = "FAIL";
    public static final String SKIP = "SKIP";

    /** {@link OidcClientSupport}가 검증할 수 있는 ID 토큰 서명 알고리즘. */
    private static final Set<String> SUPPORTED_SIGNING_ALGORITHMS =
            Set.of("RS256", "RS384", "RS512", "ES256", "ES384");
    private static final int MAX_BODY_BYTES = 256 * 1024;
    private static final long SLOW_RESPONSE_MILLIS = 3_000L;

    /** 실제 HTTP 전송. 테스트에서는 가짜 전송으로 교체한다. */
    public interface Transport {
        Response send(URI uri) throws IOException, InterruptedException;
    }

    public record Response(int status, String body, String location, boolean bodyTooLarge) {}

    /** 호스트 이름 해석. 테스트에서는 가짜 해석으로 교체한다. */
    public interface HostResolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    private final Transport transport;
    private final HostResolver resolver;
    private final int requestTimeoutSeconds;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public OidcConnectionTester(
            @Value("${cms.identity.connection-test.connect-timeout-seconds:3}")
                    int connectTimeoutSeconds,
            @Value("${cms.identity.connection-test.request-timeout-seconds:5}")
                    int requestTimeoutSeconds) {
        this(
                httpTransport(connectTimeoutSeconds, requestTimeoutSeconds),
                InetAddress::getAllByName,
                Math.max(1, requestTimeoutSeconds));
    }

    OidcConnectionTester(Transport transport, HostResolver resolver, int requestTimeoutSeconds) {
        this.transport = transport;
        this.resolver = resolver;
        this.requestTimeoutSeconds = Math.max(1, requestTimeoutSeconds);
    }

    private static Transport httpTransport(int connectTimeoutSeconds, int requestTimeoutSeconds) {
        HttpClient client =
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(Math.max(1, connectTimeoutSeconds)))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        Duration requestTimeout = Duration.ofSeconds(Math.max(1, requestTimeoutSeconds));
        return uri -> {
            HttpRequest request =
                    HttpRequest.newBuilder(uri)
                            .timeout(requestTimeout)
                            .header("Accept", "application/json")
                            .header("User-Agent", "SUNSET-CMS-IdentityConnectionTest/1.0")
                            .GET()
                            .build();
            HttpResponse<InputStream> response =
                    client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = response.body()) {
                byte[] bytes = body.readNBytes(MAX_BODY_BYTES + 1);
                boolean tooLarge = bytes.length > MAX_BODY_BYTES;
                return new Response(
                        response.statusCode(),
                        tooLarge ? "" : new String(bytes, StandardCharsets.UTF_8),
                        response.headers().firstValue("location").orElse(null),
                        tooLarge);
            }
        };
    }

    /** issuer(입력값 또는 저장값)를 테스트해 항목별 결과를 반환한다. */
    public IdentityConnectionTestResponse test(String rawIssuer) {
        String issuer = OidcClientSupport.trimTrailingSlash(rawIssuer);
        List<IdentityConnectionTestCheckResponse> checks = new ArrayList<>();
        String discoveryUrl = issuer.isEmpty() ? null : issuer + "/.well-known/openid-configuration";

        URI issuerUri = validateIssuerUrl(issuer, checks);
        if (issuerUri == null) {
            return finish(issuer, discoveryUrl, 0L, checks);
        }
        GuardOutcome guard = ssrfGuard(issuerUri.getHost());
        if (guard != null && guard.blocked()) {
            checks.add(check("ISSUER_URL", "Issuer URL 형식·보안", FAIL, guard.detail()));
            return finish(issuer, discoveryUrl, 0L, checks);
        }
        checks.add(check(
                "ISSUER_URL", "Issuer URL 형식·보안", PASS, "https 공개 주소로 확인했습니다."));
        if (guard != null) {
            checks.add(check("REACHABILITY", "디스커버리 문서 도달성", FAIL, guard.detail()));
            return finish(issuer, discoveryUrl, 0L, checks);
        }

        long startedAt = System.nanoTime();
        Response response;
        try {
            response = transport.send(URI.create(discoveryUrl));
        } catch (HttpTimeoutException e) {
            long elapsed = elapsedMillis(startedAt);
            checks.add(check(
                    "REACHABILITY", "디스커버리 문서 도달성", FAIL,
                    "응답 시간 초과로 연결하지 못했습니다(제한 " + requestTimeoutSeconds
                            + "초). IdP 주소와 방화벽·프록시 설정을 확인하세요."));
            checks.add(responseTimeCheck(elapsed));
            return finish(issuer, discoveryUrl, elapsed, checks);
        } catch (IOException e) {
            long elapsed = elapsedMillis(startedAt);
            checks.add(check(
                    "REACHABILITY", "디스커버리 문서 도달성", FAIL,
                    "연결에 실패했습니다(" + e.getClass().getSimpleName()
                            + "). IdP 주소, TLS 인증서, 네트워크 도달성을 확인하세요."));
            checks.add(responseTimeCheck(elapsed));
            return finish(issuer, discoveryUrl, elapsed, checks);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            long elapsed = elapsedMillis(startedAt);
            checks.add(check(
                    "REACHABILITY", "디스커버리 문서 도달성", FAIL, "테스트가 중단되어 확인하지 못했습니다."));
            checks.add(responseTimeCheck(elapsed));
            return finish(issuer, discoveryUrl, elapsed, checks);
        }
        long elapsed = elapsedMillis(startedAt);

        JsonNode document = validateReachability(response, checks);
        if (document != null) {
            validateDocument(issuer, document, checks);
        }
        checks.add(responseTimeCheck(elapsed));
        return finish(issuer, discoveryUrl, elapsed, checks);
    }

    /** issuer URL 자체의 형식 검증. 통과하면 URI를, 아니면 FAIL 항목을 남기고 null을 반환한다. */
    private URI validateIssuerUrl(
            String issuer, List<IdentityConnectionTestCheckResponse> checks) {
        String label = "Issuer URL 형식·보안";
        if (issuer.isEmpty()) {
            checks.add(check(
                    "ISSUER_URL", label, FAIL,
                    "issuer가 비어 있습니다. Issuer URL을 입력하거나 먼저 설정을 저장하세요."));
            return null;
        }
        URI uri;
        try {
            uri = URI.create(issuer);
        } catch (IllegalArgumentException e) {
            checks.add(check("ISSUER_URL", label, FAIL, "issuer URL 형식이 올바르지 않습니다."));
            return null;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            checks.add(check(
                    "ISSUER_URL", label, FAIL,
                    "issuer는 https URL이어야 합니다. http 주소는 연결 테스트에서 조회하지 않습니다"
                            + "(로컬 개발용 localhost IdP도 안전을 위해 테스트 대상에서 제외됩니다)."));
            return null;
        }
        if (uri.getHost() == null || uri.getHost().isBlank()) {
            checks.add(check("ISSUER_URL", label, FAIL, "호스트를 알 수 없는 issuer URL입니다."));
            return null;
        }
        if (uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null) {
            checks.add(check(
                    "ISSUER_URL", label, FAIL,
                    "issuer URL에는 사용자 정보·쿼리·프래그먼트를 넣을 수 없습니다."));
            return null;
        }
        if (uri.getPort() > 65535) {
            checks.add(check("ISSUER_URL", label, FAIL, "issuer URL의 포트 번호가 올바르지 않습니다."));
            return null;
        }
        return uri;
    }

    /** SSRF 가드 결과. blocked면 보안 차단, 아니면 DNS 실패 같은 도달성 문제다. */
    private record GuardOutcome(boolean blocked, String detail) {}

    /** 내부 주소로 풀리는 호스트면 차단 결과를, DNS 실패면 도달성 실패 결과를, 아니면 null을 반환한다. */
    private GuardOutcome ssrfGuard(String host) {
        String normalizedHost = host.toLowerCase(Locale.ROOT);
        if (normalizedHost.equals("localhost") || normalizedHost.endsWith(".localhost")) {
            return new GuardOutcome(
                    true, "내부 주소(localhost)라 안전을 위해 조회하지 않았습니다. 공개 https issuer인지 확인하세요.");
        }
        InetAddress[] addresses;
        try {
            addresses = resolver.resolve(host);
        } catch (UnknownHostException e) {
            return new GuardOutcome(
                    false, "호스트 이름을 찾을 수 없습니다(DNS 조회 실패). issuer 주소를 확인하세요.");
        }
        if (addresses.length == 0) {
            return new GuardOutcome(
                    false, "호스트 이름을 찾을 수 없습니다(DNS 조회 실패). issuer 주소를 확인하세요.");
        }
        for (InetAddress address : addresses) {
            if (address.isLoopbackAddress()
                    || address.isSiteLocalAddress()
                    || address.isLinkLocalAddress()
                    || address.isMulticastAddress()
                    || address.isAnyLocalAddress()) {
                return new GuardOutcome(
                        true,
                        "내부 네트워크 주소로 연결되는 issuer라 안전을 위해 조회하지 않았습니다. 공개 주소인지 확인하세요.");
            }
        }
        return null;
    }

    /** HTTP 응답이 디스커버리 JSON 문서인지 확인한다. 아니면 FAIL 항목을 남기고 null을 반환한다. */
    private JsonNode validateReachability(
            Response response, List<IdentityConnectionTestCheckResponse> checks) {
        String label = "디스커버리 문서 도달성";
        int status = response.status();
        if (status >= 300 && status < 400) {
            checks.add(check(
                    "REACHABILITY", label, FAIL,
                    "리다이렉트 응답(HTTP " + status + ")을 받았습니다. 안전을 위해 따라가지 않으니"
                            + " 최종 주소로 issuer를 맞추세요."));
            return null;
        }
        if (status < 200 || status >= 300) {
            checks.add(check(
                    "REACHABILITY", label, FAIL,
                    "디스커버리 문서 조회가 실패했습니다(HTTP " + status
                            + "). issuer 경로가 맞는지, IdP에서 OIDC 디스커버리가 켜져 있는지 확인하세요."));
            return null;
        }
        if (response.bodyTooLarge()) {
            checks.add(check(
                    "REACHABILITY", label, FAIL,
                    "응답 본문이 너무 커서 디스커버리 문서로 보지 않았습니다(상한 "
                            + (MAX_BODY_BYTES / 1024) + "KB)."));
            return null;
        }
        JsonNode document;
        try {
            document = objectMapper.readTree(response.body());
        } catch (IOException e) {
            document = null;
        }
        if (document == null || !document.isObject()) {
            checks.add(check(
                    "REACHABILITY", label, FAIL,
                    "HTTP " + status + " 응답을 받았지만 JSON 디스커버리 문서가 아닙니다."
                            + " issuer 경로를 확인하세요."));
            return null;
        }
        checks.add(check(
                "REACHABILITY", label, PASS, "디스커버리 문서를 조회했습니다(HTTP " + status + ")."));
        return document;
    }

    /** 디스커버리 문서 내용(issuer 일치, 필수 엔드포인트, 응답 형식, 서명 알고리즘)을 검증한다. */
    private void validateDocument(
            String issuer, JsonNode document, List<IdentityConnectionTestCheckResponse> checks) {
        String documentIssuer = OidcClientSupport.trimTrailingSlash(document.path("issuer").asText(""));
        if (documentIssuer.isEmpty()) {
            checks.add(check(
                    "ISSUER_MATCH", "issuer 일치", FAIL, "디스커버리 문서에 issuer 값이 없습니다."));
        } else if (!issuer.equals(documentIssuer)) {
            checks.add(check(
                    "ISSUER_MATCH", "issuer 일치", FAIL,
                    "문서의 issuer(" + documentIssuer + ")가 입력값과 다릅니다."
                            + " 문서의 issuer와 정확히 같은 값으로 설정해야 로그인이 동작합니다."));
        } else {
            checks.add(check("ISSUER_MATCH", "issuer 일치", PASS, "문서의 issuer가 입력값과 일치합니다."));
        }
        checks.add(endpointCheck(document, "authorization_endpoint",
                "AUTHORIZATION_ENDPOINT", "인가 엔드포인트 (authorization_endpoint)"));
        checks.add(endpointCheck(document, "token_endpoint",
                "TOKEN_ENDPOINT", "토큰 엔드포인트 (token_endpoint)"));
        checks.add(endpointCheck(document, "jwks_uri",
                "JWKS_URI", "JWKS 엔드포인트 (jwks_uri)"));
        checks.add(responseTypeCheck(document));
        checks.add(signingAlgorithmCheck(document));
    }

    private IdentityConnectionTestCheckResponse endpointCheck(
            JsonNode document, String field, String code, String label) {
        String value = document.path(field).asText("").trim();
        if (value.isEmpty()) {
            return check(code, label, FAIL, "디스커버리 문서에 " + field + "가 없습니다.");
        }
        URI uri;
        try {
            uri = URI.create(value);
        } catch (IllegalArgumentException e) {
            return check(code, label, FAIL, field + " 형식이 올바르지 않습니다: " + value);
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
            return check(
                    code, label, FAIL,
                    field + "가 https 주소가 아닙니다: " + value
                            + " (토큰·키 교환이 평문으로 나가면 안 됩니다)");
        }
        return check(code, label, PASS, value);
    }

    private IdentityConnectionTestCheckResponse responseTypeCheck(JsonNode document) {
        String code = "RESPONSE_TYPE";
        String label = "인가 응답 형식 (response_types_supported)";
        JsonNode supported = document.path("response_types_supported");
        if (!supported.isArray() || supported.isEmpty()) {
            return check(
                    code, label, WARN,
                    "문서에 response_types_supported가 없습니다. Authorization Code Flow(code) 지원 여부를 IdP에서 확인하세요.");
        }
        for (JsonNode item : supported) {
            if ("code".equals(item.asText())) {
                return check(code, label, PASS, "Authorization Code Flow(code)를 지원합니다.");
            }
        }
        return check(
                code, label, FAIL,
                "Authorization Code Flow(code)를 지원하지 않습니다. IdP 클라이언트 설정에서 code 응답 형식을 켜세요.");
    }

    private IdentityConnectionTestCheckResponse signingAlgorithmCheck(JsonNode document) {
        String code = "SIGNING_ALGORITHM";
        String label = "ID 토큰 서명 알고리즘";
        JsonNode supported = document.path("id_token_signing_alg_values_supported");
        if (!supported.isArray() || supported.isEmpty()) {
            return check(
                    code, label, WARN,
                    "문서에 서명 알고리즘이 명시되지 않았습니다. 기본값 RS256으로 가정하니 IdP 설정을 확인하세요.");
        }
        List<String> usable = new ArrayList<>();
        for (JsonNode item : supported) {
            String algorithm = item.asText("");
            if (SUPPORTED_SIGNING_ALGORITHMS.contains(algorithm)) {
                usable.add(algorithm);
            }
        }
        if (usable.isEmpty()) {
            return check(
                    code, label, FAIL,
                    "CMS가 검증할 수 있는 서명 알고리즘(RS256/384/512, ES256/384)이 없습니다."
                            + " IdP의 ID 토큰 서명 알고리즘을 확인하세요.");
        }
        return check(code, label, PASS, "사용 가능한 알고리즘: " + String.join(", ", usable));
    }

    private IdentityConnectionTestCheckResponse responseTimeCheck(long elapsedMillis) {
        if (elapsedMillis > SLOW_RESPONSE_MILLIS) {
            return check(
                    "RESPONSE_TIME", "응답 시간", WARN,
                    elapsedMillis + "ms 걸렸습니다. 로그인이 느려질 수 있으니 IdP와 네트워크 상태를 확인하세요.");
        }
        return check("RESPONSE_TIME", "응답 시간", PASS, elapsedMillis + "ms");
    }

    /** 남은 항목을 SKIP으로 채우고 성공 여부를 판정해 결과를 완성한다. */
    private IdentityConnectionTestResponse finish(
            String issuer,
            String discoveryUrl,
            long elapsedMillis,
            List<IdentityConnectionTestCheckResponse> checks) {
        List<IdentityConnectionTestCheckResponse> completed = new ArrayList<>(checks);
        addSkipIfMissing(completed, "REACHABILITY", "디스커버리 문서 도달성");
        addSkipIfMissing(completed, "ISSUER_MATCH", "issuer 일치");
        addSkipIfMissing(completed, "AUTHORIZATION_ENDPOINT",
                "인가 엔드포인트 (authorization_endpoint)");
        addSkipIfMissing(completed, "TOKEN_ENDPOINT", "토큰 엔드포인트 (token_endpoint)");
        addSkipIfMissing(completed, "JWKS_URI", "JWKS 엔드포인트 (jwks_uri)");
        addSkipIfMissing(completed, "RESPONSE_TYPE", "인가 응답 형식 (response_types_supported)");
        addSkipIfMissing(completed, "SIGNING_ALGORITHM", "ID 토큰 서명 알고리즘");
        addSkipIfMissing(completed, "RESPONSE_TIME", "응답 시간");
        boolean success = completed.stream().noneMatch(item -> FAIL.equals(item.status()));
        return new IdentityConnectionTestResponse(
                success, issuer, discoveryUrl, elapsedMillis, OffsetDateTime.now(), completed);
    }

    private void addSkipIfMissing(
            List<IdentityConnectionTestCheckResponse> checks, String code, String label) {
        boolean present = checks.stream().anyMatch(item -> code.equals(item.code()));
        if (!present) {
            checks.add(check(code, label, SKIP, "앞 단계가 실패해 검사하지 않았습니다."));
        }
    }

    private static IdentityConnectionTestCheckResponse check(
            String code, String label, String status, String detail) {
        return new IdentityConnectionTestCheckResponse(code, label, status, detail);
    }

    private static long elapsedMillis(long startedAtNanos) {
        return Math.max(0L, (System.nanoTime() - startedAtNanos) / 1_000_000L);
    }
}
