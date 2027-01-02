package com.sunset.cms.infra.security;

import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 공개(비로그인) 쓰기 엔드포인트의 IP 기준 rate limit 필터.
 *
 * <p><b>대상</b>(SecurityConfig의 permitAll·공개 허용 쓰기 경로와 일치해야 한다):
 * 공개 계정 신청, 로그인/사전 점검, 콘텐츠 조회수 기록, 배너 이벤트 기록, 동의 기록, 서명 URL 업로드(PUT).
 * 로그아웃은 멱등하고 세션 무효화만 하므로 제한하면 오히려 세션을 못 끊는 부작용이 있어 제외한다.</p>
 *
 * <p><b>저장소</b>: Redis가 있으면 Lua 스크립트로 INCR+만료를 원자적으로 수행해 다중 인스턴스에서도
 * 한도가 공유된다. Redis가 꺼져 있거나({@code cms.redis.enabled=false}) 호출이 실패하면
 * 프로세스 로컬 고정 윈도우로 폴백한다(단일 서버 구성에서도 보호가 유지되고, 다중 인스턴스에서는
 * 인스턴스 수만큼 한도가 늘어나는 한계가 있다). 클라이언트 IP는 해시해 키에 넣으므로
 * Redis·로그에 원본 IP가 남지 않는다.</p>
 *
 * <p><b>응답</b>: 초과 시 429 + {@code Retry-After}·{@code X-RateLimit-*} 헤더 +
 * ApiResponse 형식 본문(COM-004). 허용 시에도 한도·잔여 헤더를 붙인다.</p>
 */
@Component
@Slf4j
public class PublicWriteRateLimitFilter extends OncePerRequestFilter {

    private static final String KEY_PREFIX = "cms:rate-limit:public-write:";
    private static final Pattern BANNER_EVENT_PATH = Pattern.compile("^/api/site/banners/[^/]+/events$");
    private static final int MAX_LOCAL_WINDOWS = 10_000;

    /**
     * INCR과 첫 만료 설정을 한 번에 수행한다. 둘을 나누면 그 사이 장애 시 만료 없는 키가 남아
     * 해당 IP가 영구 차단될 수 있다. 반환값은 {현재 건수, 남은 밀리초}다.
     */
    @SuppressWarnings("unchecked")
    private static final DefaultRedisScript<List<Long>> FIXED_WINDOW_SCRIPT = new DefaultRedisScript<>(
            "local count = redis.call('INCR', KEYS[1])\n"
                    + "if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end\n"
                    + "local ttl = redis.call('PTTL', KEYS[1])\n"
                    + "if ttl < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); ttl = tonumber(ARGV[1]) end\n"
                    + "return {count, ttl}",
            (Class<List<Long>>) (Class<?>) List.class);

    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final PublicWriteRateLimitProperties properties;
    private final String storageContentPath;
    private final ConcurrentHashMap<String, LocalWindow> localWindows = new ConcurrentHashMap<>();

    public PublicWriteRateLimitFilter(
            ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider,
            PublicWriteRateLimitProperties properties,
            @Value("${cms.security.storage-content-path:/api/storage/content}") String storageContentPath) {
        this.stringRedisTemplateProvider = stringRedisTemplateProvider;
        this.properties = properties;
        this.storageContentPath = storageContentPath;
    }

    private record Bucket(String name, int limit, int windowSeconds) {
    }

    private record LocalWindow(long count, long expiresAtMillis) {
    }

    private record Decision(boolean allowed, long remaining, long retryAfterSeconds) {
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        Bucket bucket = properties.isEnabled() ? resolveBucket(request) : null;
        if (bucket == null || bucket.limit() <= 0) {
            filterChain.doFilter(request, response);
            return;
        }
        String key = KEY_PREFIX + bucket.name() + ":" + hashClientIp(request);
        Decision decision = check(key, bucket);
        response.setHeader("X-RateLimit-Limit", String.valueOf(bucket.limit()));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(Math.max(0L, decision.remaining())));
        if (!decision.allowed()) {
            log.warn("[RATE-LIMIT] rejected bucket={} keySuffix={} retryAfterSeconds={}",
                    bucket.name(), key.substring(key.length() - 8), decision.retryAfterSeconds());
            writeTooManyRequests(response, decision.retryAfterSeconds());
            return;
        }
        filterChain.doFilter(request, response);
    }

    private Bucket resolveBucket(HttpServletRequest request) {
        String method = request.getMethod();
        String path = requestPath(request);
        if ("POST".equals(method)) {
            if ("/api/public/account-requests".equals(path)) {
                return new Bucket("account-request",
                        properties.getAccountRequestLimit(), properties.getAccountRequestWindowSeconds());
            }
            if ("/api/auth/login".equals(path) || "/api/auth/login/probe".equals(path)) {
                return new Bucket("auth-login", properties.getLoginLimit(), properties.getLoginWindowSeconds());
            }
            if ("/api/content/contents/hits".equals(path)) {
                return new Bucket("content-hit",
                        properties.getContentHitLimit(), properties.getContentHitWindowSeconds());
            }
            if ("/api/site/consent".equals(path)) {
                return new Bucket("consent-record",
                        properties.getConsentRecordLimit(), properties.getConsentRecordWindowSeconds());
            }
            if (BANNER_EVENT_PATH.matcher(path).matches()) {
                return new Bucket("banner-event",
                        properties.getBannerEventLimit(), properties.getBannerEventWindowSeconds());
            }
        }
        if ("PUT".equals(method) && storageContentPath.equals(path)) {
            return new Bucket("storage-upload",
                    properties.getStorageUploadLimit(), properties.getStorageUploadWindowSeconds());
        }
        return null;
    }

    private static String requestPath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String contextPath = request.getContextPath();
        if (uri != null && contextPath != null && !contextPath.isEmpty() && uri.startsWith(contextPath)) {
            return uri.substring(contextPath.length());
        }
        return uri != null ? uri : "";
    }

    private Decision check(String key, Bucket bucket) {
        int windowSeconds = bucket.windowSeconds() > 0 ? bucket.windowSeconds() : 60;
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template != null) {
            try {
                List<?> result = template.execute(
                        FIXED_WINDOW_SCRIPT, List.of(key), String.valueOf(windowSeconds * 1000L));
                if (result != null && result.size() >= 2
                        && result.get(0) instanceof Number count && result.get(1) instanceof Number ttlMillis) {
                    return decision(bucket.limit(), count.longValue(), ttlMillis.longValue());
                }
                log.warn("[RATE-LIMIT] unexpected Redis script result bucket={}, falling back to local window",
                        bucket.name());
            } catch (RuntimeException e) {
                // Redis 장애 시 무제한 개방 대신 로컬 윈도우로 폴백한다(인스턴스별 한도).
                log.warn("[RATE-LIMIT] Redis check failed bucket={}, falling back to local window: {}",
                        bucket.name(), e.getMessage());
            }
        }
        return checkLocal(key, bucket.limit(), windowSeconds);
    }

    private static Decision decision(int limit, long count, long ttlMillis) {
        long retryAfterSeconds = Math.max(1L, (ttlMillis + 999L) / 1000L);
        return new Decision(count <= limit, limit - count, retryAfterSeconds);
    }

    private Decision checkLocal(String key, int limit, int windowSeconds) {
        long now = System.currentTimeMillis();
        long windowMillis = windowSeconds * 1000L;
        if (localWindows.size() >= MAX_LOCAL_WINDOWS) {
            localWindows.entrySet().removeIf(entry -> entry.getValue().expiresAtMillis() <= now);
        }
        // 상한을 넘으면 새 키를 만들지 않고 공용 overflow 윈도우로 묶는다.
        // 서로 다른 키가 계속 들어와도 맵이 무한히 커지지 않는다.
        String effectiveKey = key;
        if (!localWindows.containsKey(key) && localWindows.size() >= MAX_LOCAL_WINDOWS) {
            effectiveKey = KEY_PREFIX + "overflow";
        }
        LocalWindow window = localWindows.compute(effectiveKey, (ignored, current) -> {
            if (current == null || current.expiresAtMillis() <= now) {
                return new LocalWindow(1L, now + windowMillis);
            }
            return new LocalWindow(current.count() + 1L, current.expiresAtMillis());
        });
        return decision(limit, window.count(), Math.max(0L, window.expiresAtMillis() - now));
    }

    private String hashClientIp(HttpServletRequest request) {
        String clientIp = clientIp(request);
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(clientIp.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            // SHA-256은 모든 JVM이 제공한다. 도달하면 IP를 그대로 키에 넣지 않고 고정 버킷으로 묶는다.
            return "unknown";
        }
    }

    private String clientIp(HttpServletRequest request) {
        String remoteAddr = request.getRemoteAddr();
        // X-Forwarded-For는 BFF·nginx 같은 내부 프록시(사설·루프백 주소)에서 온
        // 요청일 때만 신뢰한다. 공개망에서 백엔드에 직접 닿은 클라이언트가 헤더를
        // 위조해 한도를 우회하는 것을 막으면서, BFF 뒤 전체 사용자가 프론트 IP
        // 하나로 묶여 합산 제한되는 문제도 해소한다.
        if (properties.isTrustForwardedFor() && isTrustedProxyAddress(remoteAddr)) {
            String forwardedFor = request.getHeader("X-Forwarded-For");
            if (forwardedFor != null && !forwardedFor.isBlank()) {
                String first = forwardedFor.split(",", 2)[0].trim();
                if (!first.isEmpty() && first.length() <= 64) {
                    return first;
                }
            }
        }
        return remoteAddr != null && !remoteAddr.isBlank() ? remoteAddr : "unknown";
    }

    static boolean isTrustedProxyAddress(String addr) {
        if (addr == null || addr.isBlank()) {
            return false;
        }
        String a = addr.trim().toLowerCase(java.util.Locale.ROOT);
        if (a.equals("::1") || a.startsWith("fe80:") || a.startsWith("fc") || a.startsWith("fd")) {
            return true;
        }
        String[] parts = a.split("\\.");
        if (parts.length != 4) {
            return false;
        }
        try {
            int p0 = Integer.parseInt(parts[0]);
            int p1 = Integer.parseInt(parts[1]);
            return p0 == 127 || p0 == 10
                    || (p0 == 172 && p1 >= 16 && p1 <= 31)
                    || (p0 == 192 && p1 == 168);
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private static void writeTooManyRequests(HttpServletResponse response, long retryAfterSeconds)
            throws IOException {
        response.setStatus(ErrorCode.TOO_MANY_REQUESTS.getHttpStatus().value());
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.setContentType("application/json;charset=UTF-8");
        // 고정 문자열만으로 조립하므로 사용자 입력이 본문에 섞이지 않는다(ApiResponse 형식과 동일).
        String body = "{\"success\":false,\"code\":\"" + ErrorCode.TOO_MANY_REQUESTS.getCode()
                + "\",\"message\":\"" + ErrorCode.TOO_MANY_REQUESTS.getMessage()
                + "\",\"timestamp\":\"" + LocalDateTime.now() + "\"}";
        response.getWriter().write(body);
    }
}
