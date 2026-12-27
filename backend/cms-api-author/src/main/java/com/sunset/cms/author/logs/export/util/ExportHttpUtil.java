package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.common.util.CommonUtil;
import jakarta.servlet.http.HttpServletRequest;

/**
 * ExportHttpUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ExportHttpUtil {

    private static final String CLIENT_USER_AGENT_HEADER = "X-Client-User-Agent";
    private static final int MAX_UA = 500;

    private ExportHttpUtil() {}

    public static String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return CommonUtil.truncateUtf16Nullable(first, 100);
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return CommonUtil.truncateUtf16Nullable(realIp.trim(), 100);
        }
        return CommonUtil.truncateUtf16Nullable(request.getRemoteAddr(), 100);
    }

    public static String resolveUserAgent(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwardedUa = request.getHeader(CLIENT_USER_AGENT_HEADER);
        if (forwardedUa != null && !forwardedUa.isBlank()) {
            return CommonUtil.truncateUtf16Nullable(forwardedUa.trim(), MAX_UA);
        }
        String ua = request.getHeader("User-Agent");
        return CommonUtil.truncateUtf16Nullable(ua != null ? ua : "", MAX_UA);
    }
}
