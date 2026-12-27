package com.sunset.cms.infra.audit;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.security.UserPrincipal;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import jakarta.servlet.http.HttpServletRequest;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Optional;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

/**
 * 감사 로그 레코드(AuditLog)를 생성하여 비동기로 DB에 적재하는 서비스. Author 전용.
 * <p>request_uri는 path만 저장(쿼리 스트링 미포함). client_ip는 X-Forwarded-For/X-Real-IP 우선이며,
 * 가능한 경우 IPv4 문자열로 정규화한다(IPv4-mapped IPv6, 루프백 등). 순수 IPv6만 있으면 null.</p>
 * <p>user_agent: Next.js 등 서버에서 백엔드로 호출할 때는 {@code User-Agent}가 node/next로 찍히므로,
 * BFF가 원본 브라우저 문자열을 {@code X-Client-User-Agent} 헤더로 넘기면 그 값을 우선한다.</p>
 * <p>resource_id: URL {@code @PathVariable}의 Long/slug만 사용한다(목록의 page 등과 혼동하지 않음).</p>
 * <p>role: 세션 인증 principal의 단일 역할({@link UserPrincipal#role()})을 기록한다.</p>
 * <p>success: 컨트롤러가 예외 없이 끝나면 true, 예외 시 false.</p>
 * <p>created_at/updated_at: 각각 요청(어드바이스) 시작·종료 시각(UTC), elapsed_ms는 그 차이(ms).</p>
 */
@Service
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
/**
 * AuditService 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditService {

    /**
     * 요청 처리 중(예: 세션 무효화) 이후 {@link SecurityContextHolder}가 비워질 수 있어,
     * 감사 기록 시점보다 앞선 시점(컨트롤러 호출 직전)의 인증 주체를 보관한다.
     */
    public record AuditActorSnapshot(String userId, String username, String role) {
    }

    private static final int MAX_ERROR_MESSAGE_LENGTH = 2000;
    private static final int MAX_USER_AGENT_LENGTH = 500;
    private static final int MAX_STACK_TRACE_LENGTH = 8000;
    private static final int MAX_REQUEST_URI_LENGTH = 500;
    private static final int MAX_SNAPSHOT_DB_CHARS = 100000;

    /**
     * 프론트(BFF)가 브라우저 원본 User-Agent를 전달할 때 사용하는 헤더명.
     */
    private static final String CLIENT_USER_AGENT_HEADER = "X-Client-User-Agent";

    private final AuditLogWriter auditLogWriter;

    public void audit(AuditEvent event) {
        AuditLog log = new AuditLog();
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        applyPrincipalAndRole(log, authentication, event.actorSnapshot());
        applyEventMetadata(log, event);
        applySnapshots(log, event);
        applyHttpRequestSnapshot(log);
        applyThrowableSnapshot(log, event.throwable(), event.errorCode(), event.errorMessage());
        applyTraceAndTiming(log, event);
        auditLogWriter.write(log);
    }

    /**
     * {@code actorSnapshot}이 있으면 우선 적용한다(로그아웃 등으로 기록 시점의 컨텍스트가 비는 경우).
     */
    private static void applyPrincipalAndRole(
            AuditLog log, Authentication authentication, AuditActorSnapshot actorSnapshot) {
        boolean appliedFromSnapshot = false;
        if (actorSnapshot != null && actorSnapshot.userId() != null) {
            log.setUserId(actorSnapshot.userId());
            log.setUsername(actorSnapshot.username());
            String snapRole = actorSnapshot.role();
            if (snapRole != null && !snapRole.isBlank()) {
                log.setRole(snapRole);
            }
            appliedFromSnapshot = true;
        }
        if (!appliedFromSnapshot && authentication != null && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof UserPrincipal p) {
            log.setUserId(p.userId());
            log.setUsername(p.displayName());
            String role = p.role();
            if (role != null && !role.isBlank()) {
                log.setRole(role);
            }
        }
        if (log.getRole() == null && authentication != null && authentication.getAuthorities() != null) {
            log.setRole(authentication.getAuthorities().stream()
                    .findFirst()
                    .map(Object::toString)
                    .orElse(null));
        }
    }

    /** Reads authenticated principal from {@link SecurityContextHolder} for audit (anonymous => null userId). */
    public static AuditActorSnapshot captureActorSnapshot() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof UserPrincipal p) {
            return new AuditActorSnapshot(p.userId(), p.displayName(), p.role());
        }
        return new AuditActorSnapshot(null, null, null);
    }

    private static void applyEventMetadata(AuditLog log, AuditEvent event) {
        log.setActionType(event.actionType());
        log.setResourceType(event.resourceType());
        log.setResourceId(event.resourceId());
        String slug = event.resourceSlug();
        log.setResourceSlug(slug != null && slug.length() > 255 ? slug.substring(0, 255) : slug);
        log.setSuccess(event.success());
        log.setResponseStatus(resolveResponseStatus(event));
    }

    private static void applySnapshots(AuditLog log, AuditEvent event) {
        log.setRequestSnapshot(truncateSnapshot(event.requestSnapshot()));
        log.setResponseSnapshot(truncateSnapshot(event.responseSnapshot()));
    }

    private static String truncateSnapshot(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        return truncate(s, MAX_SNAPSHOT_DB_CHARS);
    }

    private static int resolveResponseStatus(AuditEvent event) {
        if (event.responseStatus() != null) {
            return event.responseStatus();
        }
        return event.success() ? 200 : 500;
    }

    private static void applyHttpRequestSnapshot(AuditLog log) {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (!(attrs instanceof ServletRequestAttributes sra)) {
            return;
        }
        HttpServletRequest request = sra.getRequest();
        log.setRequestUri(truncate(request.getRequestURI(), MAX_REQUEST_URI_LENGTH));
        log.setHttpMethod(request.getMethod());
        log.setClientIp(toIpv4ClientIp(resolveClientIp(request)));
        log.setUserAgent(resolveUserAgent(request));
    }

    private void applyThrowableSnapshot(AuditLog log, Throwable throwable, String errorCode, String errorMessage) {
        if (throwable == null) {
            if (errorCode != null && !errorCode.isBlank()) {
                log.setErrorCode(truncate(errorCode, 50));
            }
            if (errorMessage != null && !errorMessage.isBlank()) {
                log.setErrorMessage(truncate(errorMessage, MAX_ERROR_MESSAGE_LENGTH));
            }
            return;
        }
        if (throwable instanceof BusinessException be) {
            log.setErrorCode(be.getErrorCode().name());
            log.setErrorMessage(truncate(be.getMessage(), MAX_ERROR_MESSAGE_LENGTH));
            return;
        }
        log.setErrorMessage(truncate(throwable.getMessage(), MAX_ERROR_MESSAGE_LENGTH));
        log.setStackTrace(buildStackTrace(throwable));
    }

    private static void applyTraceAndTiming(AuditLog log, AuditEvent event) {
        log.setTraceId(MDC.get("traceId"));
        log.setElapsedMs(event.elapsedMs());
        Instant started = Instant.ofEpochMilli(event.requestStartedAtEpochMs());
        log.setCreatedAt(OffsetDateTime.ofInstant(started, ZoneOffset.UTC));
        log.setUpdatedAt(OffsetDateTime.ofInstant(started.plusMillis(event.elapsedMs()), ZoneOffset.UTC));
    }

    public record AuditEvent(
            String actionType,
            String resourceType,
            Long resourceId,
            String resourceSlug,
            boolean success,
            Throwable throwable,
            String errorCode,
            String errorMessage,
            long requestStartedAtEpochMs,
            long elapsedMs,
            Integer responseStatus,
            String requestSnapshot,
            String responseSnapshot,
            AuditActorSnapshot actorSnapshot
    ) {
    }

    private static String resolveUserAgent(HttpServletRequest request) {
        String forwardedUa = request.getHeader(CLIENT_USER_AGENT_HEADER);
        if (forwardedUa != null && !forwardedUa.isBlank()) {
            return truncate(forwardedUa.trim(), MAX_USER_AGENT_LENGTH);
        }
        return truncate(Optional.ofNullable(request.getHeader("User-Agent")).orElse(""), MAX_USER_AGENT_LENGTH);
    }

    private static String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }

    /**
     * 감사 로그용 클라이언트 IP를 IPv4 표기로 맞춘다. IPv4-mapped/compatible IPv6는 마지막 4옥텟으로 환산,
     * {@code ::1} 등 루프백은 127.0.0.1로 통일. 순수 IPv6(공인/ULA 등)는 null.
     * IP 형태가 아닌 값(호스트명 등)은 DNS 조회 없이 원문을 길이만 제한해 반환한다.
     */
    private static String toIpv4ClientIp(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim();
        int percent = s.indexOf('%');
        if (percent > 0) {
            s = s.substring(0, percent);
        }
        if (s.startsWith("[") && s.endsWith("]") && s.length() > 2) {
            s = s.substring(1, s.length() - 1);
        }
        if (s.isBlank()) {
            return null;
        }
        if (!looksLikeIpLiteral(s)) {
            return truncate(s, 50);
        }
        try {
            InetAddress addr = InetAddress.getByName(s);
            if (addr instanceof Inet4Address) {
                return addr.getHostAddress();
            }
            if (addr.isLoopbackAddress()) {
                return "127.0.0.1";
            }
            if (addr instanceof Inet6Address inet6) {
                byte[] b = inet6.getAddress();
                if (isIpv4MappedIpv6(b) || isIpv4CompatibleEmbeddedIpv6(b)) {
                    return formatIpv4Octets(b, 12);
                }
            }
            return null;
        } catch (UnknownHostException e) {
            return truncate(s, 50);
        }
    }

    /**
     * RFC 4291 IPv4-mapped IPv6 (::ffff:x.x.x.x): 상위 80비트 0, 다음 16비트 1, 하위 32비트 IPv4.
     */
    private static boolean isIpv4MappedIpv6(byte[] b) {
        if (b == null || b.length != 16) {
            return false;
        }
        for (int i = 0; i < 10; i++) {
            if (b[i] != 0) {
                return false;
            }
        }
        return (b[10] & 0xff) == 0xff && (b[11] & 0xff) == 0xff;
    }

    /**
     * 구식 IPv4-compatible IPv6 (::/96 + IPv4). {@code ::ffff:…} 는 {@link #isIpv4MappedIpv6}에서 처리.
     */
    private static boolean isIpv4CompatibleEmbeddedIpv6(byte[] b) {
        if (b == null || b.length != 16) {
            return false;
        }
        for (int i = 0; i < 12; i++) {
            if (b[i] != 0) {
                return false;
            }
        }
        return true;
    }

    private static boolean looksLikeIpLiteral(String s) {
        if (s.indexOf(':') >= 0) {
            return true;
        }
        int dots = 0;
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '.') {
                dots++;
            } else if (ch < '0' || ch > '9') {
                return false;
            }
        }
        return dots == 3;
    }

    private static String formatIpv4Octets(byte[] addr, int offset) {
        return String.format(
                Locale.ROOT,
                "%d.%d.%d.%d",
                addr[offset] & 0xff,
                addr[offset + 1] & 0xff,
                addr[offset + 2] & 0xff,
                addr[offset + 3] & 0xff);
    }

    private static String truncate(String s, int maxLen) {
        if (s == null) return null;
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }

    private String buildStackTrace(Throwable t) {
        StringWriter sw = new StringWriter();
        PrintWriter pw = new PrintWriter(sw);
        t.printStackTrace(pw);
        return truncate(sw.toString(), MAX_STACK_TRACE_LENGTH);
    }
}

