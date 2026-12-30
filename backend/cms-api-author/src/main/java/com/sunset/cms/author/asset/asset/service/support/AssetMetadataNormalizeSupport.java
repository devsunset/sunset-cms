package com.sunset.cms.author.asset.asset.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.ArrayList;
import java.util.List;

/** 자산 메타데이터 스키마 입력 정규화 규칙을 모은 지원 클래스이다. */
public final class AssetMetadataNormalizeSupport {

    private AssetMetadataNormalizeSupport() {
    }

    public static String normalizeSchemaKey(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "schemaKey는 필수입니다.");
        }
        if (s.length() > 128) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "schemaKey는 128자 이하여야 합니다.");
        }
        return s;
    }

    public static String normalizeFieldKey(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldKey는 필수입니다.");
        }
        if (s.length() > 128) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldKey는 128자 이하여야 합니다.");
        }
        return s;
    }

    public static String normalizeNonBlank(String raw, String label) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, label + "은(는) 필수입니다.");
        }
        return s;
    }

    public static String normalizeOptionalTextOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        return s == null || s.isEmpty() ? null : s;
    }

    public static String normalizeOptionalMimeOrNull(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) return null;
        return normalizeMimeTypeOrNull(s);
    }

    public static String normalizeOptionalMimePrefixOrNull(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) return null;
        String upper = s;
        if (!upper.endsWith("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimePrefix는 'image/'처럼 '/'로 끝나야 합니다.");
        }
        if (upper.length() > 100) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimePrefix가 너무 깁니다.");
        }
        return upper;
    }

    public static String normalizeTabKey(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "tabKey는 필수입니다.");
        }
        String u = s.toUpperCase();
        if (!"BASIC".equals(u) && !"ADVANCED".equals(u) && !"TAGS".equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "tabKey는 BASIC, ADVANCED, TAGS 중 하나여야 합니다.");
        }
        return u;
    }

    public static String normalizeFieldType(String raw) {
        String s = normalizeOptionalTextOrNull(raw);
        if (s == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldType은 필수입니다.");
        }
        String u = s.toUpperCase();
        if (u.length() > 32) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fieldType이 너무 깁니다.");
        }
        return u;
    }

    public static List<String> normalizeEnumValuesOrEmpty(List<String> raw) {
        if (raw == null || raw.isEmpty()) return List.of();
        List<String> out = new ArrayList<>();
        for (String v : raw) {
            String s = v == null ? null : v.trim();
            if (s != null && !s.isEmpty()) {
                out.add(s);
            }
        }
        return out;
    }

    public static String normalizeMimeTypeOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) return null;
        if (s.length() > 100) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 너무 깁니다.");
        }
        if (!s.contains("/") || s.startsWith("/") || s.endsWith("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType 형식이 올바르지 않습니다.");
        }
        return s;
    }

}
