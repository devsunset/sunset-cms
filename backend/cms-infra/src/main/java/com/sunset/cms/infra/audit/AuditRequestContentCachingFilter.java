package com.sunset.cms.infra.audit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;

import java.io.IOException;
import java.util.Locale;

/**
 * 감사(Audit)가 HTTP 요청 본문을 스냅샷에 넣을 수 있도록, 입력 스트림을 <b>버퍼에 복사</b>해 두는 래퍼로 감쌉니다.
 * <p><b>동작 원리:</b> {@link ContentCachingRequestWrapper}는 컨트롤러가 body를 읽은 뒤에도 바이트 배열을 보관해
 * 나중에 {@code getContentAsByteArray()}로 다시 읽을 수 있습니다.</p>
 * <p><b>multipart는 제외:</b> 파일 업로드는 메모리에 전부 올리면 위험하므로 래핑하지 않습니다.</p>
 * <p>설정 {@link AuditSnapshotProperties#isRequestEnabled()}가 꺼져 있으면 아무 것도 하지 않습니다.</p>
 */
@Component
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
/**
 * AuditRequestContentCachingFilter 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditRequestContentCachingFilter extends OncePerRequestFilter {

    private final AuditSnapshotProperties snapshotProperties;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        if (!snapshotProperties.isRequestEnabled() || isMultipart(request)) {
            filterChain.doFilter(request, response);
            return;
        }
        int cacheLimit = Math.max(1, snapshotProperties.getMaxRequestChars());
        ContentCachingRequestWrapper wrapped = new ContentCachingRequestWrapper(request, cacheLimit);
        AuditRequestCachingHolder.set(wrapped);
        try {
            filterChain.doFilter(wrapped, response);
        } finally {
            AuditRequestCachingHolder.remove();
        }
    }

    private static boolean isMultipart(HttpServletRequest request) {
        String ct = request.getContentType();
        if (ct == null) {
            return false;
        }
        return ct.toLowerCase(Locale.ROOT).startsWith("multipart/");
    }
}
