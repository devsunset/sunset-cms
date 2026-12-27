package com.sunset.cms.infra.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * {@code GET} 쿼리스트링·{@code application/x-www-form-urlencoded} 폼 값에 대한 <b>XSS 1차 방어</b>입니다.
 * <p>요청 객체를 {@link XssParameterRequestWrapper}로 감싸 {@code getParameter} 계열이 이스케이프된 문자열을 돌려주게 합니다.</p>
 * <p>JSON 본문은 {@link JsonBodyXssFilter}가 담당합니다. 역할이 나뉘어 있으니 수정 시 둘 다 점검하세요.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 11)
/**
 * XssParameterFilter 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class XssParameterFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        filterChain.doFilter(new XssParameterRequestWrapper(request), response);
    }
}
