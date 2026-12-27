package com.sunset.cms.common.asset;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;

/**
 * AssetResourceKeyResolver 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AssetResourceKeyResolver {

    private static final String EXT_WEBP = ".webp";
    private static final String LEGACY_OPTIMIZED_WEBP = "original.webp";
    private static final String THUMBNAIL_WEBP = "thumbnail.webp";

    private AssetResourceKeyResolver() {
    }

    /**
     * 스토리지 조회 시 앞에서부터 시도할 오브젝트 키(절대 경로 아님, 버킷 내 키) 목록.
     *
     * @param fileKey      DB의 마스터 {@code file_key}(현재 버전 원본이 가리키는 키)
     * @param resourceName 이미 검증·정규화된 리소스 파일명(슬래시 없음)
     * @param originalName DB의 원본 표시명(경로 포함 가능)
     */
    public static List<String> resolveCandidateObjectKeys(String fileKey, String resourceName, String originalName) {
        if (resourceName == null || resourceName.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "리소스 경로가 비어 있습니다.");
        }
        String k = fileKey.trim().replace("..", "").replaceAll("^/+", "");
        int lastSlash = k.lastIndexOf('/');
        if (lastSlash < 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "file_key 형식이 올바르지 않습니다.");
        }
        String dir = k.substring(0, lastSlash);
        String lastSeg = k.substring(lastSlash + 1);

        if (resourceName.equals(lastSeg)) {
            return List.of(k);
        }

        String origLast = basenameOfPath(originalName);
        if (!origLast.isEmpty() && resourceName.equals(origLast)) {
            return List.of(k);
        }

        if (LEGACY_OPTIMIZED_WEBP.equals(resourceName)) {
            return copyDistinctOrdered(dir + "/" + canonicalWebpFileName(lastSeg), dir + "/" + LEGACY_OPTIMIZED_WEBP);
        }

        if (!isSafeSiblingFileName(resourceName)) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "요청한 리소스를 찾을 수 없습니다.");
        }

        String primary = dir + "/" + resourceName;
        if (shouldTryLegacyOptimizedWebpFallback(resourceName, lastSeg)) {
            return copyDistinctOrdered(primary, dir + "/" + LEGACY_OPTIMIZED_WEBP);
        }
        return List.of(primary);
    }

    private static boolean shouldTryLegacyOptimizedWebpFallback(String resourceName, String masterLastSeg) {
        if (!resourceName.toLowerCase(Locale.ROOT).endsWith(EXT_WEBP)) {
            return false;
        }
        if (THUMBNAIL_WEBP.equals(resourceName)) {
            return false;
        }
        if (isResizedWebpFileName(resourceName)) {
            return false;
        }
        return resourceName.equals(canonicalWebpFileName(masterLastSeg));
    }

    /**
     * 리사이즈 산출물 {@code {base}_{w}_{h}.webp} 는 레거시 {@code original.webp} 폴백 대상이 아니다.
     */
    private static boolean isResizedWebpFileName(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(EXT_WEBP)) {
            return false;
        }
        return name.matches("(?i).+_\\d+_\\d+\\.webp");
    }

    private static String canonicalWebpFileName(String masterLastSegment) {
        int dot = masterLastSegment.lastIndexOf('.');
        String base = dot > 0 ? masterLastSegment.substring(0, dot) : masterLastSegment;
        return sanitizeBaseNameSegment(base) + EXT_WEBP;
    }

    private static String sanitizeBaseNameSegment(String base) {
        String s = base.trim();
        if (s.isEmpty()) {
            return "asset";
        }
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c <= ' ' || c == '/' || c == '\\') {
                sb.append('_');
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static String basenameOfPath(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            return "";
        }
        String t = originalName.trim().replace('\\', '/');
        int slash = t.lastIndexOf('/');
        return slash >= 0 ? t.substring(slash + 1) : t;
    }

    private static boolean isSafeSiblingFileName(String name) {
        if (name.isBlank()) {
            return false;
        }
        if (name.contains("/") || name.contains("\\") || name.contains("..")) {
            return false;
        }
        return name.matches("^[\\p{L}\\p{N}._-]+$");
    }

    private static List<String> copyDistinctOrdered(String first, String second) {
        LinkedHashSet<String> set = new LinkedHashSet<>(2);
        if (first != null && !first.isBlank()) {
            set.add(first);
        }
        if (second != null && !second.isBlank()) {
            set.add(second);
        }
        return List.copyOf(new ArrayList<>(set));
    }
}
