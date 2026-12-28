package com.sunset.cms.infra.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * {@link UserPrincipal#mustChangePassword()} 인 세션은 비밀번호 변경·로그아웃 외 API를 차단한다.
 * <p>Author(cms-api-author) 세션 로그인에 사용한다. Publish 등 비세션 API는 보통 해당 Principal이 없어 통과한다.</p>
 */
@Component
/**
 * MustChangePasswordFilter 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class MustChangePasswordFilter extends OncePerRequestFilter {

    private final ObjectMapper objectMapper;

    public MustChangePasswordFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !auth.isAuthenticated()
                || !(auth.getPrincipal() instanceof UserPrincipal principal)
                || !principal.mustChangePassword()) {
            filterChain.doFilter(request, response);
            return;
        }

        String uri = request.getRequestURI();
        String method = request.getMethod();
        if (isAllowed(method, uri)) {
            filterChain.doFilter(request, response);
            return;
        }

        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", Boolean.FALSE);
        body.put("code", ErrorCode.PASSWORD_CHANGE_REQUIRED.name());
        body.put("message", ErrorCode.PASSWORD_CHANGE_REQUIRED.getMessage());
        body.put("data", null);
        body.put("timestamp", LocalDateTime.now());
        byte[] json = objectMapper.writeValueAsBytes(body);
        response.getOutputStream().write(json);
    }

    private static boolean isAllowed(String method, String uri) {
        return "POST".equals(method)
                && ("/api/auth/change-password".equals(uri)
                        || "/api/auth/logout".equals(uri)
                        || "/api/auth/login".equals(uri)
                        || "/api/auth/login/probe".equals(uri));
    }
}
