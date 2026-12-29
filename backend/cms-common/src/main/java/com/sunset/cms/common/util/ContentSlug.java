package com.sunset.cms.common.util;

import java.util.Locale;
import java.util.Set;

/**
 * ContentSlug 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ContentSlug {

    public static final int MAX_LENGTH = 1024;

    private static final Set<String> RESERVED =
            Set.of("api", "admin", "search", "contents", "static", "favicon.ico", "by-slug", "sitemap", "assets");

    private ContentSlug() {}

    /** 공백 제거·소문자. 슬래시는 제거하지 않고 입력값 그대로 유지한다. */
    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String t = raw.trim().toLowerCase(Locale.ROOT);
        if (t.isEmpty()) {
            return null;
        }
        return t;
    }

    /**
     * 단일 세그먼트: {@code [a-z0-9]+(-[a-z0-9]+)*}
     */
    public static boolean isValidFormat(String normalized) {
        if (normalized == null || normalized.isBlank() || normalized.length() > MAX_LENGTH) {
            return false;
        }
        return isValidSingleSegment(normalized);
    }

    private static boolean isValidSingleSegment(String value) {
        int n = value.length();
        if (n == 0) {
            return false;
        }
        int i = 0;
        while (i < n) {
            if (!isLowerAlphaNum(value.charAt(i))) {
                return false;
            }
            while (i < n && isLowerAlphaNum(value.charAt(i))) {
                i++;
            }
            if (i == n) {
                return true;
            }
            if (value.charAt(i) != '-') {
                return false;
            }
            i++;
        }
        return false;
    }

    private static boolean isLowerAlphaNum(char c) {
        return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');
    }

    public static boolean isReserved(String normalized) {
        return normalized != null && RESERVED.contains(normalized);
    }

    public static boolean isReservedPath(String normalized) {
        return isReserved(normalized);
    }
}
