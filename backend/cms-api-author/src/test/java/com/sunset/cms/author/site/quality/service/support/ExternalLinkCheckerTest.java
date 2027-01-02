package com.sunset.cms.author.site.quality.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.quality.service.support.ExternalLinkChecker;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.util.ArrayDeque;
import java.util.Queue;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** 외부 링크 판정과 SSRF 차단(사설 주소·리다이렉트 재검사)을 가짜 전송으로 고정한다. */
class ExternalLinkCheckerTest {

    private static ExternalLinkChecker checker(
            ExternalLinkChecker.Transport transport) {
        return new ExternalLinkChecker(transport, host -> new InetAddress[] {
            InetAddress.getByAddress(host, new byte[] {93, (byte) 184, (byte) 216, 34})
        });
    }

    @Test
    void okAndBrokenClassification() {
        assertThat(checker((uri, method) -> new ExternalLinkChecker.Response(200, null))
                        .check("https://example.com/a").outcome())
                .isEqualTo(ExternalLinkChecker.OK);
        ExternalLinkChecker.Result notFound =
                checker((uri, method) -> new ExternalLinkChecker.Response(404, null))
                        .check("https://example.com/gone");
        assertThat(notFound.outcome()).isEqualTo(ExternalLinkChecker.BROKEN);
        assertThat(notFound.httpStatus()).isEqualTo(404);
        assertThat(checker((uri, method) -> new ExternalLinkChecker.Response(403, null))
                        .check("https://example.com/a").outcome())
                .isEqualTo(ExternalLinkChecker.WARNING);
    }

    @Test
    void headNotAllowedFallsBackToGet() {
        AtomicInteger calls = new AtomicInteger();
        ExternalLinkChecker checker = checker((uri, method) -> {
            calls.incrementAndGet();
            return "HEAD".equals(method)
                    ? new ExternalLinkChecker.Response(405, null)
                    : new ExternalLinkChecker.Response(200, null);
        });
        assertThat(checker.check("https://example.com/a").outcome()).isEqualTo(ExternalLinkChecker.OK);
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    void redirectToPrivateAddressIsBlockedWithoutRequest() {
        AtomicInteger calls = new AtomicInteger();
        ExternalLinkChecker checker = new ExternalLinkChecker(
                (uri, method) -> {
                    calls.incrementAndGet();
                    return new ExternalLinkChecker.Response(302, "http://127.0.0.1:8081/admin");
                },
                host -> host.equals("127.0.0.1")
                        ? new InetAddress[] {InetAddress.getLoopbackAddress()}
                        : new InetAddress[] {InetAddress.getByAddress(host, new byte[] {93, (byte) 184, (byte) 216, 34})});
        ExternalLinkChecker.Result result = checker.check("https://example.com/a");
        assertThat(result.outcome()).isEqualTo(ExternalLinkChecker.BLOCKED);
        assertThat(calls.get()).isEqualTo(1);
    }

    @Test
    void privateHostIsNeverRequested() {
        AtomicInteger calls = new AtomicInteger();
        ExternalLinkChecker checker = new ExternalLinkChecker(
                (uri, method) -> {
                    calls.incrementAndGet();
                    return new ExternalLinkChecker.Response(200, null);
                },
                host -> new InetAddress[] {InetAddress.getByAddress(host, new byte[] {10, 0, 0, 5})});
        assertThat(checker.check("http://internal.example/admin").outcome())
                .isEqualTo(ExternalLinkChecker.BLOCKED);
        assertThat(calls.get()).isZero();
    }

    @Test
    void connectionFailureIsBroken() {
        ExternalLinkChecker checker = checker((uri, method) -> {
            throw new IOException("connect failed");
        });
        assertThat(checker.check("https://example.com/a").outcome())
                .isEqualTo(ExternalLinkChecker.BROKEN);
    }

    @Test
    void redirectLoopStopsAtLimit() {
        Queue<ExternalLinkChecker.Response> responses = new ArrayDeque<>();
        for (int i = 0; i < 10; i++) {
            responses.add(new ExternalLinkChecker.Response(302, "/next" + i));
        }
        ExternalLinkChecker checker = checker((uri, method) -> responses.remove());
        ExternalLinkChecker.Result result = checker.check("https://example.com/start");
        assertThat(result.outcome()).isEqualTo(ExternalLinkChecker.WARNING);
        assertThat(result.detail()).contains("리다이렉트");
    }

    @Test
    void dnsFailureIsBroken() {
        ExternalLinkChecker checker = new ExternalLinkChecker(
                (uri, method) -> new ExternalLinkChecker.Response(200, null),
                host -> {
                    throw new java.net.UnknownHostException(host);
                });
        ExternalLinkChecker.Result result = checker.check("https://no-such-host.example/");
        assertThat(result.outcome()).isEqualTo(ExternalLinkChecker.BROKEN);
        assertThat(result.detail()).contains("DNS");
    }

    @Test
    void nonHttpSchemeIsBlocked() {
        ExternalLinkChecker checker = checker((uri, method) -> new ExternalLinkChecker.Response(200, null));
        assertThat(checker.check("file:///etc/passwd").outcome())
                .isEqualTo(ExternalLinkChecker.BLOCKED);
        URI uri = URI.create("https://example.com");
        assertThat(uri.getHost()).isEqualTo("example.com");
    }
}
