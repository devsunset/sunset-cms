package com.sunset.cms.system.common.util;

import com.sunset.cms.system.common.exception.BusinessException;
import com.sunset.cms.system.common.exception.ErrorCode;

/**
 * CommonUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class CommonUtil {

    private CommonUtil() {}

    /** Default max length used by {@link #safeMessage(Throwable, int)}. */
    public static final int DEFAULT_MAX_MESSAGE_LEN = 500;
    /** Short fallback label when a default non-empty message is required. */
    public static final String DEFAULT_EMPTY_MESSAGE = "export failed";

    /**
     * Trims the string; returns null if empty after trim.
     *
     * @param s input string
     * @return trimmed string, or null if blank
     */
    public static String blankToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /**
     * Without trimming: returns null if the string is null or blank (see {@link String#isBlank()}).
     *
     * @param s input string
     * @return null if null or blank; otherwise the original reference
     */
    public static String blankToNullNoTrim(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        return s;
    }

    /**
     * Truncates {@link Throwable#getMessage()} after trim; if missing, uses the exception simple class name.
     * If {@code e} is null, returns the literal four characters {@code null}.
     *
     * @param e throwable (may be null)
     * @return safe short text for logging or responses
     */
    public static String safeMessage(Throwable e) {
        return safeMessage(e, DEFAULT_MAX_MESSAGE_LEN);
    }

    /**
     * Same as {@link #safeMessage(Throwable)} but with an explicit max length.
     *
     * @param e throwable (may be null)
     * @param maxLen maximum message length; longer messages are cut from the start
     * @return truncated message, simple name, or the string "null"
     */
    public static String safeMessage(Throwable e, int maxLen) {
        if (e == null) {
            return "null";
        }
        String m = e.getMessage();
        if (m == null) {
            return e.getClass().getSimpleName();
        }
        String t = m.trim();
        if (t.length() > maxLen) {
            return t.substring(0, maxLen);
        }
        return t;
    }

    /**
     * Truncates to maxLen; if message is null or empty, returns defaultValue.
     *
     * @param message original string
     * @param maxLen max length
     * @param defaultValue value when message is null or empty
     * @return truncated string or defaultValue
     */
    public static String truncateOrDefault(String message, int maxLen, String defaultValue) {
        if (message == null || message.isEmpty()) {
            return defaultValue;
        }
        if (message.length() <= maxLen) {
            return message;
        }
        return message.substring(0, maxLen);
    }

    /**
     * In EXPORT page mode, requires both page and pageSize or throws {@link ErrorCode#INVALID_INPUT}.
     *
     * @param pageMode whether page mode is on
     * @param page one-based page index
     * @param pageSize page size
     */
    public static void validatePageMode(boolean pageMode, Integer page, Integer pageSize) {
        if (!pageMode) {
            return;
        }
        if (page == null || pageSize == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
    }
}
