package com.sunset.cms.infra.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * 익명·미인증 요청이 보호 리소스에 도달했을 때 기본 {@link AuthenticationEntryPoint}는
 * 본문 없는 401/403에 가까운 응답을 내기 쉽습니다. BFF/프론트가 {@link ApiResponse} JSON으로
 * 일관되게 처리할 수 있도록 {@code AUTH-001}과 함께 401을 반환합니다.
 */
@Component
@RequiredArgsConstructor
/**
 * ApiAwareAuthenticationEntryPoint 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class ApiAwareAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper;

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ApiResponse<Void> body = ApiResponse.error(ErrorCode.UNAUTHORIZED.getCode(), ErrorCode.UNAUTHORIZED.getMessage());
        objectMapper.writeValue(response.getWriter(), body);
    }
}
