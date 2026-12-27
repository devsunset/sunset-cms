package com.sunset.cms.infra.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.regex.Pattern;

/**
 * 요청 URI/헤더에 캐리지 리턴·라인피드가 섞여 있으면 거부합니다.
 * <p><b>위협:</b> HTTP 응답 분할(Response Splitting)이나 헤더 주입으로 캐시·브라우저 동작을 악용할 수 있습니다.
 * 사용자 입력이 헤더에 그대로 반영되는 코드와 함께 방어층으로 둡니다.</p>
 * <p>정상적인 URL 인코딩 범위를 벗어난 개행은 400으로 응답합니다.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
@Slf4j
/**
 * CrlfFilter 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class CrlfFilter extends OncePerRequestFilter {

    private static final Pattern CRLF = Pattern.compile("(?:%0d%0a|%0a|%0d|\\r|\\n)", Pattern.CASE_INSENSITIVE);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (containsCrlf(request)) {
            log.warn("[CRLF] Rejected request with CR/LF in header or URI: uri={}", request.getRequestURI());
            response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Invalid request");
            return;
        }
        filterChain.doFilter(request, response);
    }

    private boolean containsCrlf(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (uri != null && CRLF.matcher(uri).find()) {
            return true;
        }
        String query = request.getQueryString();
        if (query != null && CRLF.matcher(query).find()) {
            return true;
        }
        for (String name : Collections.list(request.getHeaderNames())) {
            if (name != null && CRLF.matcher(name).find()) {
                return true;
            }
            for (String value : Collections.list(request.getHeaders(name))) {
                if (value != null && CRLF.matcher(value).find()) {
                    return true;
                }
            }
        }
        return false;
    }
}
