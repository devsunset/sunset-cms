package com.sunset.cms.infra.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * 필터 체인(예: {@code authorizeHttpRequests().authenticated()})에서 익명 사용자가 보호 리소스에 접근할 때
 * 기본 403(또는 빈 본문)으로 떨어지는 문제를 막습니다.
 * <p>익명·미인증은 <b>401 + AUTH-001</b>, 인증된 사용자의 권한 부족은 <b>403 + AUTH-004</b>로 구분합니다.
 * 프론트는 BFF {@code /api/admin/*} 에서 401만 세션 종료 플로우로 처리할 수 있습니다.</p>
 */
@Component
@RequiredArgsConstructor
/**
 * ApiAwareAccessDeniedHandler 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class ApiAwareAccessDeniedHandler implements AccessDeniedHandler {

    private final ObjectMapper objectMapper;

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth instanceof AnonymousAuthenticationToken) {
            writeJson(response, HttpServletResponse.SC_UNAUTHORIZED, ErrorCode.UNAUTHORIZED);
            return;
        }
        writeJson(response, HttpServletResponse.SC_FORBIDDEN, ErrorCode.ACCESS_DENIED);
    }

    private void writeJson(HttpServletResponse response, int status, ErrorCode errorCode) throws IOException {
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ApiResponse<Void> body = ApiResponse.error(errorCode.getCode(), errorCode.getMessage());
        objectMapper.writeValue(response.getWriter(), body);
    }
}
