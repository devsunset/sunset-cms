package com.sunset.cms.infra.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.regex.Pattern;

/**
 * <b>보조적</b> SQL 인젝션 방어: 쿼리스트링·폼 파라미터에 흔한 공격 패턴이 보이면 로그를 남기고 선택적으로 400을 반환합니다.
 * <p><b>1차 방어는 항상 파라미터 바인딩:</b> MyBatis에서 문자열 연결로 SQL을 만들지 않고 {@code #{}} 를 쓰는 것이 본질입니다.
 * 이 필터는 그 위에 “이상 징후 조기 차단” 역할만 합니다.</p>
 * <p><b>JSON Body는 검사하지 않음:</b> 본문까지 정규식으로 훑으면 정상 데이터(이름에 작은따옴표 등) 오탐이 많아집니다.</p>
 * <p>{@code security.sql-injection-filter.block} 로 차단 여부를 끌 수 있습니다(감사 로그만).</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
@Slf4j
/**
 * SqlInjectionRequestFilter 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public class SqlInjectionRequestFilter extends OncePerRequestFilter {

    /** SQL 주석 및 문장 분리 + 키워드 조합만 검사 (최소 패턴, 오탐 최소화) */
    private static final Pattern[] SUSPICIOUS_PATTERNS = {
            Pattern.compile("(?:^|[^\\w])--(?:\\s|$)", Pattern.CASE_INSENSITIVE),          // SQL line comment (-- )
            Pattern.compile("/\\*", Pattern.CASE_INSENSITIVE),                             // block comment start
            Pattern.compile("\\*/", Pattern.CASE_INSENSITIVE),                              // block comment end
            Pattern.compile(";\\s*(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|EXEC|EXECUTE|DECLARE|CAST)\\s", Pattern.CASE_INSENSITIVE)
    };

    @Value("${security.sql-injection-filter.block:true}")
    private boolean blockOnMatch;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String matched = checkQueryStringAndParams(request);
        if (matched != null) {
            log.warn("[SQL-INJECTION] Suspicious pattern in request: uri={}, pattern={}", request.getRequestURI(), matched);
            if (blockOnMatch) {
                response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Invalid request");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * Query String과 request parameter 값만 검사. Body는 읽지 않음.
     * @return 매칭된 패턴 설명, 없으면 null
     */
    private String checkQueryStringAndParams(HttpServletRequest request) {
        String fromQuery = matchSuspiciousInQueryString(request.getQueryString());
        if (fromQuery != null) {
            return fromQuery;
        }
        return matchSuspiciousInParameters(request);
    }

    private static String matchSuspiciousInQueryString(String queryString) {
        if (queryString == null) {
            return null;
        }
        String decoded = decode(queryString);
        if (decoded == null) {
            return null;
        }
        String m = matchAny(decoded);
        return m != null ? "queryString:" + m : null;
    }

    private static String matchSuspiciousInParameters(HttpServletRequest request) {
        for (String name : Collections.list(request.getParameterNames())) {
            String[] values = request.getParameterValues(name);
            if (values == null) {
                continue;
            }
            for (String value : values) {
                if (value == null) {
                    continue;
                }
                String m = matchAny(value);
                if (m != null) {
                    return "param:" + name + ":" + m;
                }
            }
        }
        return null;
    }

    private static String matchAny(String input) {
        for (Pattern p : SUSPICIOUS_PATTERNS) {
            if (p.matcher(input).find()) {
                return p.pattern();
            }
        }
        return null;
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s;
        }
    }
}
