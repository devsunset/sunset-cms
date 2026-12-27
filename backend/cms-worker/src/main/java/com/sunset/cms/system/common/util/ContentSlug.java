package com.sunset.cms.system.common.util;

import java.util.Locale;
import java.util.Set;

/**
 * ContentSlug 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ContentSlug {

    /** 허용되는 슬러그 최대 길이. */
    public static final int MAX_LENGTH = 1024;

    private static final Set<String> RESERVED =
            Set.of("api", "admin", "search", "contents", "static", "favicon.ico", "by-slug");

    private ContentSlug() {}

    /**
     * 앞뒤 공백 제거, 소문자화. 빈 문자열이면 null.
     *
     * @param raw 사용자 입력 슬러그
     * @return 정규화된 문자열 또는 null
     */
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
     * 단일 경로 세그먼트 형식(소문자 영숫자·하이픈) 및 길이 제한을 만족하는지 검사한다.
     *
     * @param normalized {@link #normalize(String)} 결과 권장
     * @return 형식이 유효하면 true
     */
    public static boolean isValidFormat(String normalized) {
        if (normalized == null || normalized.isBlank() || normalized.length() > MAX_LENGTH) {
            return false;
        }
        return isValidSingleSegment(normalized);
    }

    /** 소문자·숫자와 하이픈으로만 이루어진 단일 세그먼트(연속 하이픈 없음)인지 검사한다. */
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

    /** 소문자 영문 또는 숫자 여부. */
    private static boolean isLowerAlphaNum(char c) {
        return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');
    }

    /**
     * 시스템 예약 단어(api, admin 등)와 정확히 일치하는지 검사한다.
     *
     * @param normalized {@link #normalize(String)} 된 한 세그먼트
     * @return 예약어와 일치하면 true
     */
    public static boolean isReserved(String normalized) {
        return normalized != null && RESERVED.contains(normalized);
    }

    /**
     * {@link #isReserved(String)} 과 동일. 경로 한 세그먼트 기준.
     *
     * @param normalized 정규화된 슬러그 세그먼트
     * @return 예약 경로면 true
     */
    public static boolean isReservedPath(String normalized) {
        return isReserved(normalized);
    }
}
