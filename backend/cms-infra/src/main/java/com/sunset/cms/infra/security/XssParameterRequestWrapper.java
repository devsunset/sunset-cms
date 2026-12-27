package com.sunset.cms.infra.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import org.owasp.encoder.Encode;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * XssParameterRequestWrapper 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public final class XssParameterRequestWrapper extends HttpServletRequestWrapper {

    private static final Set<String> EXCLUDED_PARAMS = Set.of("password", "refreshToken");

    private Map<String, String[]> parameterMap;

    public XssParameterRequestWrapper(HttpServletRequest request) {
        super(request);
    }

    @Override
    public String getParameter(String name) {
        String[] values = getParameterValues(name);
        return values != null && values.length > 0 ? values[0] : null;
    }

    @Override
    public String[] getParameterValues(String name) {
        if (name == null) {
            return null;
        }
        String[] raw = super.getParameterValues(name);
        if (raw == null) {
            return null;
        }
        if (EXCLUDED_PARAMS.contains(name.toLowerCase())) {
            return raw;
        }
        String[] encoded = new String[raw.length];
        for (int i = 0; i < raw.length; i++) {
            encoded[i] = raw[i] != null ? Encode.forHtml(raw[i]) : null;
        }
        return encoded;
    }

    @Override
    public Map<String, String[]> getParameterMap() {
        if (parameterMap != null) {
            return parameterMap;
        }
        Map<String, String[]> raw = super.getParameterMap();
        if (raw == null || raw.isEmpty()) {
            parameterMap = Collections.emptyMap();
            return parameterMap;
        }
        parameterMap = new HashMap<>(raw.size());
        for (Map.Entry<String, String[]> e : raw.entrySet()) {
            parameterMap.put(e.getKey(), getParameterValues(e.getKey()));
        }
        return Collections.unmodifiableMap(parameterMap);
    }
}
