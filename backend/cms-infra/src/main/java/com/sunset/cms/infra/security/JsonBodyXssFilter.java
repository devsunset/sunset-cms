package com.sunset.cms.infra.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.owasp.encoder.Encode;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * {@code Content-Type: application/json} 인 POST/PUT/PATCH 요청 본문을 파싱해 <b>문자열 필드에 HTML 이스케이프</b>를 적용합니다.
 * <p><b>왜 필터인가:</b> 컨트롤러에 도달하기 전에 한 번 정규화하면, 이후 로깅·저장 경로에서 XSS 페이로드가 퍼지는 것을 줄입니다.
 * OWASP Java Encoder를 사용합니다.</p>
 * <p><b>제외 키:</b> {@code password}, {@code refreshToken}, {@code body} 등은 이스케이프하면 로그인/본문 편집이 깨지므로 스킵합니다.</p>
 * <p><b>한계:</b> 모든 JSON 구조·인코딩을 완벽히 커버하지 못할 수 있으므로, 출력 시 이스케이프·CSP 등 <b>다층 방어</b>를 유지하세요.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
@RequiredArgsConstructor
@Slf4j
public class JsonBodyXssFilter extends OncePerRequestFilter {

    @SuppressWarnings("java:S2068")
    // cssBody는 CSS 본문이라 따옴표·>·&를 이스케이프하면 선택자가 깨진다.
    // 저장 시 CssThemeValidator가 위험 구문을 차단하므로 원문 그대로 통과시킨다.
    private static final Set<String> EXCLUDED_KEYS = Set.of("password", "refreshtoken", "body", "cssbody");
    private static final int MAX_BODY_SIZE = 2 * 1024 * 1024; // 2MB

    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String method = request.getMethod();
        String contentType = request.getContentType();
        if (!isJsonBodyRequest(method, contentType)) {
            filterChain.doFilter(request, response);
            return;
        }
        byte[] body = readBody(request);
        if (body.length == 0) {
            filterChain.doFilter(request, response);
            return;
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            JsonNode sanitized = sanitize(root, null);
            byte[] out = objectMapper.writeValueAsBytes(sanitized);
            HttpServletRequest wrapped = new XssBodyRequestWrapper(request, out);
            filterChain.doFilter(wrapped, response);
        } catch (IOException | RuntimeException e) {
            log.warn("[XSS] JSON body sanitize failed: {}", e.getMessage());
            // sendError는 ERROR 디스패치를 유발해 공개 엔드포인트에서 401로 가려질 수
            // 있으므로 표준 ApiResponse 본문으로 직접 400을 반환한다.
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType("application/json");
            objectMapper.writeValue(response.getWriter(),
                    ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "요청 본문이 올바른 JSON이 아닙니다."));
        }
    }

    private static boolean isJsonBodyRequest(String method, String contentType) {
        if (contentType == null) {
            return false;
        }
        String ct = contentType.split(";")[0].trim().toLowerCase();
        // Spring Jackson은 application/*+json도 @RequestBody로 바인딩하므로 같은 범위를 검사한다.
        if (!"application/json".equals(ct) && !ct.endsWith("+json")) {
            return false;
        }
        return "POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method);
    }

    private byte[] readBody(HttpServletRequest request) throws IOException {
        try (InputStream in = request.getInputStream();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            int total = 0;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_BODY_SIZE) {
                    throw new IOException("Request body too large");
                }
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    private JsonNode sanitize(JsonNode node, String parentKey) {
        if (node == null) {
            return node;
        }
        switch (node.getNodeType()) {
            case STRING:
                if (parentKey != null) {
                    String k = parentKey.toLowerCase();
                    // password* 계열 값은 이스케이프하면 인증/변경 로직이 깨지므로 예외 처리한다.
                    // (ex: currentPassword/newPassword 등)
                    if (EXCLUDED_KEYS.contains(k) || k.contains("password")) {
                        return node;
                    }
                }
                return objectMapper.getNodeFactory().textNode(Encode.forHtml(node.asText()));
            case OBJECT:
                ObjectNode obj = (ObjectNode) node;
                ObjectNode out = objectMapper.createObjectNode();
                for (var entry : obj.properties()) {
                    out.set(entry.getKey(), sanitize(entry.getValue(), entry.getKey()));
                }
                return out;
            case ARRAY:
                ArrayNode arr = (ArrayNode) node;
                ArrayNode outArr = objectMapper.createArrayNode();
                for (JsonNode child : arr) {
                    outArr.add(sanitize(child, null));
                }
                return outArr;
            default:
                return node;
        }
    }
}
