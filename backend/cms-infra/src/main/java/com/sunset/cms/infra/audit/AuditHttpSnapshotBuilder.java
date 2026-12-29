package com.sunset.cms.infra.audit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.Part;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import org.springframework.web.util.ContentCachingRequestWrapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 감사 테이블에 넣을 <b>요청/응답 요약 JSON 문자열</b>을 만듭니다.
 * <p>쿼리 파라미터, 폼 필드, 캐시된 JSON body, 컨트롤러 반환 객체(직렬화 가능한 경우)를 수집합니다.</p>
 * <p><b>제외:</b> multipart 파일 파트, 스트리밍 바이너리 응답 등은 용량·민감도 때문에 넣지 않습니다.</p>
 * <p>민감 필드는 {@link AuditPiiMaskUtil}로 마스킹합니다.</p>
 */
@Component
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
@Slf4j
/**
 * AuditHttpSnapshotBuilder 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditHttpSnapshotBuilder {

    private static final int MAX_MULTIPART_FIELD_BYTES = 8192;

    private final ObjectMapper objectMapper;
    private final AuditSnapshotProperties snapshotProperties;

    public String buildRequestSnapshot(HttpServletRequest request) {
        if (!snapshotProperties.isRequestEnabled()) {
            return null;
        }
        try {
            ObjectNode root = objectMapper.createObjectNode();
            appendQueryToRoot(request, root);
            appendParamsOrMultipartToRoot(request, root);
            appendCachedBody(request, root);
            if (root.isEmpty()) {
                return null;
            }
            String json = objectMapper.writeValueAsString(root);
            return truncate(json, snapshotProperties.getMaxRequestChars());
        } catch (IOException | RuntimeException e) {
            return buildRequestSnapshotError();
        }
    }

    private void appendQueryToRoot(HttpServletRequest request, ObjectNode root) {
        String qs = request.getQueryString();
        if (qs != null && !qs.isBlank()) {
            root.set("query", parseQueryMasked(qs));
        }
    }

    private void appendParamsOrMultipartToRoot(HttpServletRequest request, ObjectNode root) {
        if (isMultipart(request)) {
            ObjectNode mp = readMultipartTextParts(request);
            if (mp != null && !mp.isEmpty()) {
                root.set("multipartFields", mp);
            }
            return;
        }
        appendParameterMapToRoot(request, root);
    }

    private void appendParameterMapToRoot(HttpServletRequest request, ObjectNode root) {
        Map<String, String[]> pm = request.getParameterMap();
        if (pm == null || pm.isEmpty()) {
            return;
        }
        ObjectNode params = objectMapper.createObjectNode();
        for (Map.Entry<String, String[]> e : pm.entrySet()) {
            String key = e.getKey();
            String[] vals = e.getValue();
            if (vals == null || vals.length == 0) {
                params.putNull(key);
            } else if (vals.length == 1) {
                putMasked(params, key, vals[0]);
            } else {
                params.set(key, objectMapper.valueToTree(maskValues(key, vals)));
            }
        }
        root.set("parameters", params);
    }

    private void appendCachedBody(HttpServletRequest request, ObjectNode root) throws IOException {
        ContentCachingRequestWrapper caching = AuditRequestCachingHolder.get();
        if (caching == null) {
            return;
        }
        byte[] buf = caching.getContentAsByteArray();
        if (buf.length == 0) {
            return;
        }
        if (isMultipart(request)) {
            return;
        }
        String ct = request.getContentType();
        if (isJsonContentType(ct)) {
            try {
                JsonNode body = objectMapper.readTree(buf);
                root.set("body", AuditPiiMaskUtil.maskJson(body));
            } catch (IOException e) {
                log.debug("audit request body JSON parse skipped: {}", e.getMessage());
                root.put(
                        "bodyRaw",
                        truncate(new String(buf, StandardCharsets.UTF_8), snapshotProperties.getMaxRequestChars()));
            }
        } else {
            root.put(
                    "bodyRaw",
                    truncate(new String(buf, StandardCharsets.UTF_8), snapshotProperties.getMaxRequestChars()));
        }
    }

    public String buildResponseSnapshot(Object returnValue) {
        if (!snapshotProperties.isResponseEnabled()) {
            return null;
        }
        Object body = unwrapReturn(returnValue);
        if (body == null) {
            return null;
        }
        if (isBinaryLike(body)) {
            return truncate("\"[BINARY_OR_STREAM]\"", snapshotProperties.getMaxResponseChars());
        }
        try {
            JsonNode tree = objectMapper.valueToTree(body);
            JsonNode masked = AuditPiiMaskUtil.maskJson(tree);
            String json = objectMapper.writeValueAsString(masked);
            return truncate(json, snapshotProperties.getMaxResponseChars());
        } catch (IOException | RuntimeException e) {
            return fallbackResponseSnapshot(body);
        }
    }

    private String buildRequestSnapshotError() {
        return truncate("{\"error\":\"request_snapshot_failed\"}", snapshotProperties.getMaxRequestChars());
    }

    private String fallbackResponseSnapshot(Object body) {
        return truncate(String.valueOf(body), snapshotProperties.getMaxResponseChars());
    }

    private static Object unwrapReturn(Object returnValue) {
        if (returnValue instanceof ResponseEntity<?> re) {
            return re.getBody();
        }
        return returnValue;
    }

    private static boolean isBinaryLike(Object body) {
        return body instanceof Resource
                || body instanceof StreamingResponseBody
                || body instanceof byte[];
    }

    private ObjectNode readMultipartTextParts(HttpServletRequest request) {
        ObjectNode mp = objectMapper.createObjectNode();
        try {
            for (Part p : request.getParts()) {
                appendTextPart(mp, p);
            }
        } catch (ServletException | IOException e) {
            log.debug("audit multipart text parts partial: {}", e.getMessage());
        }
        return mp;
    }

    private void appendTextPart(ObjectNode mp, Part p) throws IOException {
        String fn = p.getSubmittedFileName();
        if (fn != null && !fn.isBlank()) {
            return;
        }
        String name = p.getName();
        if (name == null) {
            return;
        }
        byte[] b = p.getInputStream().readNBytes(MAX_MULTIPART_FIELD_BYTES + 1);
        if (b.length > MAX_MULTIPART_FIELD_BYTES) {
            putMasked(mp, name, "[TRUNCATED_FIELD]");
            return;
        }
        String val = new String(b, StandardCharsets.UTF_8);
        putMasked(mp, name, val);
    }

    private void putMasked(ObjectNode node, String key, String value) {
        if (AuditPiiMaskUtil.isSensitiveFieldName(key)) {
            node.put(key, "***");
        } else {
            node.put(key, value == null ? "" : value);
        }
    }

    private static String[] maskValues(String key, String[] vals) {
        if (!AuditPiiMaskUtil.isSensitiveFieldName(key)) {
            return vals;
        }
        String[] out = new String[vals.length];
        for (int i = 0; i < vals.length; i++) {
            out[i] = "***";
        }
        return out;
    }

    private JsonNode parseQueryMasked(String qs) {
        Map<String, String> map = new LinkedHashMap<>();
        for (String pair : qs.split("&")) {
            if (pair.isEmpty()) {
                continue;
            }
            int eq = pair.indexOf('=');
            String rawKey = eq < 0 ? pair : pair.substring(0, eq);
            String rawVal = eq < 0 ? "" : pair.substring(eq + 1);
            String key = urlDecode(rawKey);
            String val = urlDecode(rawVal);
            if (AuditPiiMaskUtil.isSensitiveFieldName(key)) {
                val = "***";
            }
            map.put(key, val);
        }
        return objectMapper.valueToTree(map);
    }

    private static String urlDecode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s;
        }
    }

    private static boolean isMultipart(HttpServletRequest request) {
        String ct = request.getContentType();
        if (ct == null) {
            return false;
        }
        return ct.toLowerCase(Locale.ROOT).startsWith("multipart/");
    }

    private static boolean isJsonContentType(String contentType) {
        if (contentType == null) {
            return false;
        }
        String base = contentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        return "application/json".equals(base);
    }

    private static String truncate(String s, int maxChars) {
        if (s == null) {
            return null;
        }
        if (maxChars <= 0) {
            return "";
        }
        return s.length() <= maxChars ? s : s.substring(0, maxChars) + "…[truncated]";
    }
}
