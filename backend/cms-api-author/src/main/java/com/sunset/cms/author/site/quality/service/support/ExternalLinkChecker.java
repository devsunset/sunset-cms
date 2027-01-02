package com.sunset.cms.author.site.quality.service.support;

import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * ExternalLinkChecker 클래스.
 *
 * 외부 링크 한 건을 실제로 호출해 살아 있는지 확인한다.
 * 운영자가 입력한 주소로 서버가 요청을 보내는 구조라 SSRF 방어가 필수다:
 * http/https만 허용하고, 호스트가 사설·루프백·링크로컬·멀티캐스트 주소로
 * 풀리면 요청하지 않으며, 리다이렉트 단계마다 같은 검사를 다시 한다.
 * (DNS 응답이 검사와 실제 연결 사이에 바뀌는 재바인딩까지는 막지 못한다.)
 */
@Component
public class ExternalLinkChecker {

    public static final String OK = "OK";
    public static final String BROKEN = "BROKEN";
    public static final String WARNING = "WARNING";
    public static final String BLOCKED = "BLOCKED";

    private static final int MAX_REDIRECTS = 5;

    /** 실제 HTTP 전송. 테스트에서는 가짜 전송으로 교체한다. */
    public interface Transport {
        Response send(URI uri, String method) throws IOException, InterruptedException;
    }

    public record Response(int status, String location) {}

    /** 호스트 이름 해석. 테스트에서는 가짜 해석으로 교체한다. */
    public interface HostResolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    public record Result(String outcome, Integer httpStatus, String detail) {}

    private final Transport transport;
    private final HostResolver resolver;

    @Autowired
    public ExternalLinkChecker(
            @Value("${cms.quality-check.external.connect-timeout-seconds:3}") int connectTimeoutSeconds,
            @Value("${cms.quality-check.external.request-timeout-seconds:5}") int requestTimeoutSeconds) {
        this(httpTransport(connectTimeoutSeconds, requestTimeoutSeconds), InetAddress::getAllByName);
    }

    ExternalLinkChecker(Transport transport, HostResolver resolver) {
        this.transport = transport;
        this.resolver = resolver;
    }

    private static Transport httpTransport(int connectTimeoutSeconds, int requestTimeoutSeconds) {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(Math.max(1, connectTimeoutSeconds)))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        Duration requestTimeout = Duration.ofSeconds(Math.max(1, requestTimeoutSeconds));
        return (uri, method) -> {
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(requestTimeout)
                    .header("User-Agent", "SUNSET-CMS-LinkChecker/1.0")
                    .header("Accept", "*/*")
                    .method(method, HttpRequest.BodyPublishers.noBody())
                    .build();
            HttpResponse<InputStream> response =
                    client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            // 본문은 읽지 않고 바로 닫는다(상태 코드만 필요).
            response.body().close();
            return new Response(
                    response.statusCode(),
                    response.headers().firstValue("location").orElse(null));
        };
    }

    public Result check(String url) {
        URI current;
        try {
            current = URI.create(url.trim());
        } catch (IllegalArgumentException e) {
            return new Result(BROKEN, null, "주소 형식이 올바르지 않습니다.");
        }
        String method = "HEAD";
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            Result guard = guard(current);
            if (guard != null) {
                return guard;
            }
            Response response;
            try {
                response = transport.send(current, method);
            } catch (HttpTimeoutException e) {
                return new Result(BROKEN, null, "응답 시간 초과로 연결하지 못했습니다.");
            } catch (IOException e) {
                return new Result(BROKEN, null, "연결에 실패했습니다(" + e.getClass().getSimpleName() + ").");
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new Result(WARNING, null, "검사가 중단되어 확인하지 못했습니다.");
            }
            int status = response.status();
            if ((status == 405 || status == 501) && "HEAD".equals(method)) {
                // HEAD를 받지 않는 서버는 GET으로 다시 확인한다.
                method = "GET";
                hop--;
                continue;
            }
            if (status >= 300 && status < 400 && response.location() != null && !response.location().isBlank()) {
                if (hop == MAX_REDIRECTS) {
                    return new Result(WARNING, status, "리다이렉트가 " + MAX_REDIRECTS + "회를 넘어 최종 주소를 확인하지 못했습니다.");
                }
                try {
                    current = current.resolve(response.location().trim());
                } catch (IllegalArgumentException e) {
                    return new Result(BROKEN, status, "리다이렉트 주소 형식이 올바르지 않습니다.");
                }
                if (status == 303) {
                    method = "GET";
                }
                continue;
            }
            return classify(status);
        }
        return new Result(WARNING, null, "최종 주소를 확인하지 못했습니다.");
    }

    private Result classify(int status) {
        if (status >= 200 && status < 300) {
            return new Result(OK, status, "정상 응답(" + status + ")");
        }
        if (status == 404 || status == 410) {
            return new Result(BROKEN, status, "페이지가 없습니다(" + status + ").");
        }
        if (status == 401 || status == 403) {
            return new Result(WARNING, status,
                    "접근이 제한됐습니다(" + status + "). 로그인 필요 페이지이거나 자동 검사를 막는 사이트일 수 있어 직접 확인이 필요합니다.");
        }
        if (status == 429) {
            return new Result(WARNING, status, "요청이 많아 일시 제한됐습니다(429). 잠시 뒤 다시 검사하세요.");
        }
        if (status >= 500) {
            return new Result(WARNING, status, "상대 서버 오류입니다(" + status + "). 일시 장애일 수 있어 다시 검사하세요.");
        }
        if (status >= 400) {
            return new Result(BROKEN, status, "요청이 거부됐습니다(" + status + ").");
        }
        return new Result(WARNING, status, "예상하지 못한 응답입니다(" + status + ").");
    }

    /** 요청하면 안 되는 주소거나 이름 해석이 안 되면 그 결과를, 아니면 null을 반환한다. */
    private Result guard(URI uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            return new Result(BLOCKED, null, "http/https 주소가 아니어서 검사하지 않았습니다.");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            return new Result(BLOCKED, null, "호스트를 알 수 없는 주소라 검사하지 않았습니다.");
        }
        InetAddress[] addresses;
        try {
            addresses = resolver.resolve(host);
        } catch (UnknownHostException e) {
            return new Result(BROKEN, null, "호스트 이름을 찾을 수 없습니다(DNS 조회 실패).");
        }
        for (InetAddress address : addresses) {
            if (address.isLoopbackAddress()
                    || address.isSiteLocalAddress()
                    || address.isLinkLocalAddress()
                    || address.isMulticastAddress()
                    || address.isAnyLocalAddress()) {
                return new Result(BLOCKED, null, "내부 네트워크 주소로 연결되는 링크라 안전을 위해 검사하지 않았습니다. 공개 주소인지 확인하세요.");
            }
        }
        return null;
    }
}
