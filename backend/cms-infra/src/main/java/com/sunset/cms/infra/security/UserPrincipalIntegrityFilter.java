package com.sunset.cms.infra.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 인증이 성립된 요청 중 {@link UserPrincipal}을 principal로 쓰는 경우 {@code userId}가 비어 있지 않음을 보장한다.
 * <p>컨트롤러·서비스마다 {@code requireUserPrincipal}을 반복 호출하지 않도록 한곳에서 검증한다.
 * X509 등 principal이 {@link UserPrincipal}이 아닌 인증 경로는 그대로 통과한다.</p>
 */
@Component
public class UserPrincipalIntegrityFilter extends OncePerRequestFilter {

    private final ObjectMapper objectMapper;

    public UserPrincipalIntegrityFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        // 로그인/로그아웃 진입점은 깨진 세션이 있어도 재로그인으로 복구할 수 있어야 한다.
        String uri = request.getRequestURI();
        if ("/api/auth/login".equals(uri) || "/api/auth/login/probe".equals(uri)
                || "/api/auth/logout".equals(uri)) {
            filterChain.doFilter(request, response);
            return;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            filterChain.doFilter(request, response);
            return;
        }
        if (auth.getPrincipal() instanceof UserPrincipal up
                && (up.userId() == null || up.userId().isBlank())) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            ApiResponse<Void> body = ApiResponse.error(
                    ErrorCode.UNAUTHORIZED.getCode(),
                    UserPrincipal.MISSING_USER_ID_MESSAGE);
            objectMapper.writeValue(response.getWriter(), body);
            return;
        }
        filterChain.doFilter(request, response);
    }
}
