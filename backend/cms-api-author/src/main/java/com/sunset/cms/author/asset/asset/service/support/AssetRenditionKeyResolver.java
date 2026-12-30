package com.sunset.cms.author.asset.asset.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/**
 * 렌디션 variant 해석과 technical_metadata에서 오브젝트 키 찾기.
 */
public final class AssetRenditionKeyResolver {

    private AssetRenditionKeyResolver() {
    }

    public sealed interface RequestedRendition permits RequestedWidthRendition, RequestedProfileRendition {

        String format();
    }

    public record RequestedWidthRendition(int width, String format) implements RequestedRendition {}

    public record RequestedProfileRendition(String profile, String format) implements RequestedRendition {}

    public static RequestedRendition parseRequestedRendition(String variant) {
        if (variant == null || variant.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "렌디션 variant가 비어 있습니다.");
        }

        String v = variant.trim();
        Matcher profile = AssetSupport.PROFILE_RENDITION_VARIANT.matcher(v);
        if (profile.matches()) {
            String p = profile.group(1).toLowerCase();
            String format = profile.group(2).toLowerCase();
            return new RequestedProfileRendition(p, format);
        }

        Matcher m = AssetSupport.RENDITION_VARIANT.matcher(v);
        if (!m.matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "렌디션 variant는 {폭}.{webp|jpg|png} 또는 {pc|mobile}.webp 형식이어야 합니다.");
        }
        int width = Integer.parseInt(m.group(1));
        if (!AssetSupport.RENDITION_WIDTHS.contains(width)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 렌디션 폭입니다.");
        }
        String format = m.group(2).toLowerCase();
        return new RequestedWidthRendition(width, format);
    }

    /**
     * {@code technical_metadata.renditions}에서 width·format이 일치하는 항목의 {@code key}를 반환한다.
     */
    public static String findRenditionObjectKey(Map<String, Object> technical, int width, String format) {
        if (technical == null || technical.isEmpty()) {
            return null;
        }
        Object renditionsObj = technical.get(AssetSupport.TECH_RENDITIONS);
        if (!(renditionsObj instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            RenditionCandidate c = toRenditionCandidate(o);
            if (c == null) {
                continue;
            }
            if (c.width() == width && format.equals(c.format())) {
                return c.key();
            }
        }
        return null;
    }

    public record RenditionCandidate(int width, String format, String key) {}

    public static RenditionCandidate toRenditionCandidate(Object raw) {
        if (!(raw instanceof Map<?, ?> m)) {
            return null;
        }
        Map<String, Object> item = AssetSupport.toStringKeyMap(m);
        Integer width = parseIntOrNull(item.get(AssetSupport.DERIVATIVE_FIELD_WIDTH));
        String format = normalizeRenditionFormat(item.get(AssetSupport.DERIVATIVE_FIELD_FORMAT));
        String key = normalizeStringOrNull(item.get("key"));
        if (width == null || format == null || key == null) {
            return null;
        }
        return new RenditionCandidate(width, format, key);
    }

    public static Integer parseIntOrNull(Object o) {
        if (o instanceof Number n) {
            return n.intValue();
        }
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        if (s.isEmpty()) {
            return null;
        }
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static String normalizeRenditionFormat(Object o) {
        String s = normalizeStringOrNull(o);
        if (s == null) {
            return null;
        }
        String fmt = s.toLowerCase();
        return "jpeg".equals(fmt) ? "jpg" : fmt;
    }

    public static String normalizeStringOrNull(Object o) {
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        return s.isEmpty() ? null : s;
    }

    public static String resolveRenditionObjectKey(Map<String, Object> technical, RequestedRendition requested) {
        if (requested instanceof RequestedProfileRendition(String profile, String format)) {
            String byProfile = findRenditionObjectKeyByProfile(technical, profile, format);
            if (byProfile != null && !byProfile.isBlank()) {
                return byProfile;
            }
            // legacy 호환: profile 필드가 없으면 width 매핑으로 폴백
            Integer mappedWidth = "mobile".equals(profile) ? 640 : 1280;
            return findRenditionObjectKey(technical, mappedWidth, format);
        }
        if (requested instanceof RequestedWidthRendition(int width, String format)) {
            return findRenditionObjectKey(technical, width, format);
        }
        return null;
    }

    public static String findRenditionObjectKeyByProfile(Map<String, Object> technical, String profile, String format) {
        if (technical == null || technical.isEmpty()) {
            return null;
        }
        Object renditionsObj = technical.get(AssetSupport.TECH_RENDITIONS);
        if (!(renditionsObj instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            ProfileRenditionCandidate c = toProfileRenditionCandidate(o);
            if (c != null && profile.equalsIgnoreCase(c.profile()) && format.equals(c.format())) {
                return c.key();
            }
        }
        return null;
    }

    public record ProfileRenditionCandidate(String profile, String format, String key) {}

    public static ProfileRenditionCandidate toProfileRenditionCandidate(Object raw) {
        if (!(raw instanceof Map<?, ?> m)) {
            return null;
        }
        Map<String, Object> item = AssetSupport.toStringKeyMap(m);
        String profile = normalizeStringOrNull(item.get("profile"));
        String format = normalizeRenditionFormat(item.get(AssetSupport.DERIVATIVE_FIELD_FORMAT));
        String key = normalizeStringOrNull(item.get("key"));
        if (profile == null || format == null || key == null) {
            return null;
        }
        return new ProfileRenditionCandidate(profile, format, key);
    }

    /**
     * 사용자가 업로드한 모바일 전용 원본 오브젝트 키. 잘못된 저장값은 무시하고 다음 우선순위로 넘긴다.
     */
    public static String resolveCustomMobileSourceKey(Map<String, Object> custom) {
        if (custom == null || custom.isEmpty()) {
            return null;
        }
        Object o = custom.get(AssetSupport.CUSTOM_MOBILE_SOURCE_KEY);
        if (o == null) {
            return null;
        }
        String s = String.valueOf(o).trim();
        if (s.isEmpty()) {
            return null;
        }
        try {
            return AssetSupport.sanitizeFileKey(s);
        } catch (BusinessException e) {
            return null;
        }
    }
}
