package com.sunset.cms.common.util;

/**
 * PiiDisplayMaskUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class PiiDisplayMaskUtil {

    private PiiDisplayMaskUtil() {}

    /**
     * 이메일: 로컬 파트 앞 1~2자 + {@code ***@} + 도메인(그대로). 형식이 아니면 {@code ***}.
     */
    public static String maskEmailForExport(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String s = raw.trim();
        int at = s.indexOf('@');
        if (at <= 0 || at == s.length() - 1) {
            return "***";
        }
        String local = s.substring(0, at);
        String domain = s.substring(at + 1);
        if (local.isEmpty()) {
            return "***";
        }
        String visible = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return visible + "***@" + domain;
    }

    /**
     * 전화: 숫자만 추출. 10자리 이상이면 앞 3·뒤 4 자리만 노출하고 가운데 {@code ****}. 그 외는 최소 {@code ****}.
     */
    public static String maskPhoneForExport(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() < 4) {
            return "****";
        }
        if (digits.length() >= 10) {
            String head = digits.substring(0, 3);
            String tail = digits.substring(digits.length() - 4);
            return head + "-****-" + tail;
        }
        return digits.charAt(0) + "***";
    }
}
