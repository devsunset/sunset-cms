package com.sunset.cms.infra.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import jakarta.servlet.FilterChain;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class PublicWriteRateLimitFilterTest {

    private PublicWriteRateLimitProperties properties() {
        PublicWriteRateLimitProperties properties = new PublicWriteRateLimitProperties();
        properties.setAccountRequestLimit(2);
        properties.setLoginLimit(2);
        properties.setBannerEventLimit(1);
        return properties;
    }

    @SuppressWarnings("unchecked")
    private PublicWriteRateLimitFilter filter(PublicWriteRateLimitProperties properties,
                                             StringRedisTemplate template) {
        ObjectProvider<StringRedisTemplate> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(template);
        return new PublicWriteRateLimitFilter(provider, properties, "/api/storage/content");
    }

    private MockHttpServletRequest request(String method, String path, String remoteAddr) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setRemoteAddr(remoteAddr);
        return request;
    }

    private int run(PublicWriteRateLimitFilter filter, MockHttpServletRequest request,
                    MockHttpServletResponse response, AtomicInteger chainCalls) throws Exception {
        FilterChain chain = (req, res) -> chainCalls.incrementAndGet();
        filter.doFilter(request, response, chain);
        return response.getStatus();
    }

    @Test
    void accountRequestLimitRejectsWith429AndRetryAfter() throws Exception {
        PublicWriteRateLimitFilter filter = filter(properties(), null);
        AtomicInteger chainCalls = new AtomicInteger();
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.1"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
        MockHttpServletResponse second = new MockHttpServletResponse();
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.1"),
                second, chainCalls)).isEqualTo(200);
        assertThat(second.getHeader("X-RateLimit-Limit")).isEqualTo("2");
        assertThat(second.getHeader("X-RateLimit-Remaining")).isEqualTo("0");
        MockHttpServletResponse third = new MockHttpServletResponse();
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.1"),
                third, chainCalls)).isEqualTo(429);
        assertThat(third.getHeader("Retry-After")).isNotBlank();
        assertThat(third.getContentAsString()).contains("COM-004");
        assertThat(chainCalls.get()).isEqualTo(2);
        // 다른 IP는 별도 버킷이다.
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.2"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
    }

    @Test
    void loginAndProbeShareOneBucket() throws Exception {
        PublicWriteRateLimitFilter filter = filter(properties(), null);
        AtomicInteger chainCalls = new AtomicInteger();
        run(filter, request("POST", "/api/auth/login", "10.0.0.3"),
                new MockHttpServletResponse(), chainCalls);
        run(filter, request("POST", "/api/auth/login/probe", "10.0.0.3"),
                new MockHttpServletResponse(), chainCalls);
        assertThat(run(filter, request("POST", "/api/auth/login", "10.0.0.3"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(429);
    }

    @Test
    void bannerEventPathMatchedAndUnrelatedPathsPass() throws Exception {
        PublicWriteRateLimitFilter filter = filter(properties(), null);
        AtomicInteger chainCalls = new AtomicInteger();
        assertThat(run(filter, request("POST", "/api/site/banners/42/events", "10.0.0.4"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
        assertThat(run(filter, request("POST", "/api/site/banners/42/events", "10.0.0.4"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(429);
        for (int i = 0; i < 5; i++) {
            assertThat(run(filter, request("GET", "/api/public/account-requests", "10.0.0.4"),
                    new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
            assertThat(run(filter, request("POST", "/api/auth/logout", "10.0.0.4"),
                    new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
        }
    }

    @Test
    void forwardedForIgnoredUnlessTrusted() throws Exception {
        PublicWriteRateLimitProperties untrusted = properties();
        PublicWriteRateLimitFilter filter = filter(untrusted, null);
        AtomicInteger chainCalls = new AtomicInteger();
        for (int i = 0; i < 2; i++) {
            MockHttpServletRequest req = request("POST", "/api/public/account-requests", "10.0.0.5");
            req.addHeader("X-Forwarded-For", "1.2.3." + i);
            run(filter, req, new MockHttpServletResponse(), chainCalls);
        }
        MockHttpServletRequest spoofed = request("POST", "/api/public/account-requests", "10.0.0.5");
        spoofed.addHeader("X-Forwarded-For", "9.9.9.9");
        assertThat(run(filter, spoofed, new MockHttpServletResponse(), chainCalls)).isEqualTo(429);

        PublicWriteRateLimitProperties trusted = properties();
        trusted.setTrustForwardedFor(true);
        PublicWriteRateLimitFilter trustedFilter = filter(trusted, null);
        for (int i = 0; i < 3; i++) {
            MockHttpServletRequest req = request("POST", "/api/public/account-requests", "10.0.0.5");
            req.addHeader("X-Forwarded-For", "1.2.3." + i + ", 10.0.0.5");
            assertThat(run(trustedFilter, req, new MockHttpServletResponse(), chainCalls))
                    .isEqualTo(200);
        }
    }

    @Test
    void redisFailureFallsBackToLocalWindow() throws Exception {
        StringRedisTemplate template = mock(StringRedisTemplate.class);
        when(template.execute(any(), anyList(), any())).thenThrow(new RuntimeException("redis down"));
        PublicWriteRateLimitFilter filter = filter(properties(), template);
        AtomicInteger chainCalls = new AtomicInteger();
        run(filter, request("POST", "/api/public/account-requests", "10.0.0.6"),
                new MockHttpServletResponse(), chainCalls);
        run(filter, request("POST", "/api/public/account-requests", "10.0.0.6"),
                new MockHttpServletResponse(), chainCalls);
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.6"),
                new MockHttpServletResponse(), chainCalls)).isEqualTo(429);
    }

    @Test
    void redisScriptResultDrivesDecision() throws Exception {
        StringRedisTemplate template = mock(StringRedisTemplate.class);
        when(template.execute(any(), anyList(), any()))
                .thenReturn(List.of(3L, 45_000L));
        PublicWriteRateLimitFilter filter = filter(properties(), template);
        AtomicInteger chainCalls = new AtomicInteger();
        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.7"),
                response, chainCalls)).isEqualTo(429);
        assertThat(response.getHeader("Retry-After")).isEqualTo("45");
        assertThat(chainCalls.get()).isZero();
    }

    @Test
    void disabledFilterPassesEverything() throws Exception {
        PublicWriteRateLimitProperties properties = properties();
        properties.setEnabled(false);
        PublicWriteRateLimitFilter filter = filter(properties, null);
        AtomicInteger chainCalls = new AtomicInteger();
        for (int i = 0; i < 5; i++) {
            assertThat(run(filter, request("POST", "/api/public/account-requests", "10.0.0.8"),
                    new MockHttpServletResponse(), chainCalls)).isEqualTo(200);
        }
        assertThat(chainCalls.get()).isEqualTo(5);
    }
}
