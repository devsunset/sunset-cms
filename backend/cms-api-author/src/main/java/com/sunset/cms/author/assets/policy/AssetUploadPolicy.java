package com.sunset.cms.author.assets.policy;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * AssetUploadPolicy 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AssetUploadPolicy {
    /** Office Open XML Word */
    public static final String MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    /** Office Open XML Excel */
    public static final String MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    /** Office Open XML PowerPoint */
    public static final String MIME_PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

    /**
     * 한 MIME 타입에 대한 허용 규칙입니다.
     *
     * @param mime        Content-Type으로 들어오는 값(소문자 정규화 후 조회)
     * @param extensions  사용자에게 보여 줄 수 있는 확장자 목록(검증 보조용)
     * @param maxBytes    허용 최대 바이트(초과 시 거부)
     */
    public record Rule(
            String mime,
            List<String> extensions,
            long maxBytes
    ) {
    }

    private static final long MB = 1024L * 1024L;

    // Phase A (권장) + Phase B/C는 정책 합의 후 확장.
    private static final List<Rule> CATALOG = List.of(
            // images
            new Rule("image/jpeg", List.of("jpg", "jpeg"), 20L * MB),
            new Rule("image/png", List.of("png"), 20L * MB),
            new Rule("image/webp", List.of("webp"), 20L * MB),
            new Rule("image/gif", List.of("gif"), 20L * MB),
            new Rule("image/svg+xml", List.of("svg"), 5L * MB),

            // documents
            new Rule("application/pdf", List.of("pdf"), 50L * MB),
            new Rule(MIME_DOCX, List.of("docx"), 50L * MB),
            new Rule(MIME_XLSX, List.of("xlsx"), 50L * MB),
            new Rule(MIME_PPTX, List.of("pptx"), 50L * MB),
            new Rule("text/plain", List.of("txt"), 10L * MB),
            new Rule("text/csv", List.of("csv"), 10L * MB)
    );

    private static final Map<String, Rule> RULE_BY_MIME = CATALOG.stream()
            .collect(java.util.stream.Collectors.toUnmodifiableMap(Rule::mime, r -> r));

    private AssetUploadPolicy() {
    }

    /** 운영·관리 UI에서 “허용 목록”을 보여 줄 때 사용할 수 있는 불변 카탈로그입니다. */
    public static List<Rule> catalog() {
        return CATALOG;
    }

    /** 주어진 MIME이 정책에 있으면 해당 {@link Rule}를 반환합니다. */
    public static Optional<Rule> ruleForMime(String mimeType) {
        if (mimeType == null) return Optional.empty();
        String key = mimeType.trim().toLowerCase(Locale.ROOT);
        return Optional.ofNullable(RULE_BY_MIME.get(key));
    }

    /** 업로드 허용 MIME 여부(목록에 있는지). */
    public static boolean isAllowedMime(String mimeType) {
        return ruleForMime(mimeType).isPresent();
    }

    /** MIME이 허용되고, 파일 크기가 해당 규칙의 상한 이하인지 검사합니다. */
    public static boolean isFileSizeAllowed(String mimeType, long fileSize) {
        return ruleForMime(mimeType).map(r -> fileSize > 0 && fileSize <= r.maxBytes()).orElse(false);
    }

    /** 비교용으로 MIME 문자열을 trim·소문자화합니다. 빈 문자열은 null로 취급합니다. */
    public static String normalizeMimeOrNull(String mimeType) {
        if (mimeType == null) return null;
        String s = mimeType.trim().toLowerCase(Locale.ROOT);
        return s.isEmpty() ? null : s;
    }

    /** image/ 로 시작하는지(렌디션·썸네일 대상 판별 등). */
    public static boolean isImageMime(String mimeType) {
        String m = normalizeMimeOrNull(mimeType);
        return m != null && m.startsWith("image/");
    }

    /**
     * 비동기 렌디션(WebP 변환 등) 파이프라인을 태울지 여부입니다.
     * <p>Author API의 내부 렌디션 프로세서가 처리하는 MIME(jpeg/png/webp/svg)만 true입니다.
     * GIF 등 그 외 허용 이미지는 등록 시 즉시 {@code PROCESSED}로 두고 렌디션은 생략합니다(불필요한 실패 상태 방지).</p>
     */
    public static boolean requiresAsyncRendition(String mimeType) {
        String m = normalizeMimeOrNull(mimeType);
        if (m == null) {
            return false;
        }
        return switch (m) {
            case "image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml" -> true;
            default -> false;
        };
    }
}
