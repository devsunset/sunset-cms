package com.sunset.cms.infra.audit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;

import java.util.Locale;
import java.util.Set;

/**
 * AuditPiiMaskUtil 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public final class AuditPiiMaskUtil {

    private static final String MASK = "***";
    private static final int MAX_DEPTH = 24;
    private static final Set<String> SENSITIVE_TOKENS = Set.of(
            "password",
            "passwd",
            "pwd",
            "secret",
            "token",
            "refreshtoken",
            "authorization",
            "cookie",
            "session",
            "email",
            "mail",
            "phone",
            "mobile",
            "tel",
            "ssn",
            "resident",
            "rrn",
            "card",
            "accountnumber",
            "accountno",
            "creditcard");

    private AuditPiiMaskUtil() {}

    public static boolean isSensitiveFieldName(String name) {
        if (name == null || name.isBlank()) {
            return false;
        }
        String lower = name.toLowerCase(Locale.ROOT);
        for (String t : SENSITIVE_TOKENS) {
            if (lower.contains(t)) {
                return true;
            }
        }
        return false;
    }

    public static JsonNode maskJson(JsonNode node) {
        return maskJsonDepth(node, 0);
    }

    private static JsonNode maskJsonDepth(JsonNode node, int depth) {
        if (node == null || node.isNull()) {
            return node;
        }
        if (depth > MAX_DEPTH) {
            return TextNode.valueOf(MASK);
        }
        if (node.isObject()) {
            ObjectNode copy = node.deepCopy();
            for (var e : copy.properties()) {
                String key = e.getKey();
                JsonNode v = e.getValue();
                if (isSensitiveFieldName(key)) {
                    copy.set(key, TextNode.valueOf(MASK));
                } else if (v.isObject() || v.isArray()) {
                    copy.set(key, maskJsonDepth(v, depth + 1));
                }
            }
            return copy;
        }
        if (node.isArray()) {
            ArrayNode arr = node.deepCopy();
            for (int i = 0; i < arr.size(); i++) {
                arr.set(i, maskJsonDepth(arr.get(i), depth + 1));
            }
            return arr;
        }
        return node;
    }
}
