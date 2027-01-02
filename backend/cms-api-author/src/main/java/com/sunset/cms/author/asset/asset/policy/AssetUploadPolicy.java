package com.sunset.cms.author.asset.asset.policy;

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
            new Rule("text/csv", List.of("csv"), 10L * MB),

            // videos (업로드 후 포스터 썸네일·재생용 MP4 사본을 비동기 생성한다)
            new Rule("video/mp4", List.of("mp4", "m4v"), 200L * MB),
            new Rule("video/webm", List.of("webm"), 200L * MB),
            new Rule("video/quicktime", List.of("mov"), 200L * MB)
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

    /** video/ 로 시작하는지(동영상 처리 파이프라인 대상 판별). */
    public static boolean isVideoMime(String mimeType) {
        String m = normalizeMimeOrNull(mimeType);
        return m != null && m.startsWith("video/");
    }

    /**
     * 비동기 렌디션(WebP 변환 등) 파이프라인을 태울지 여부입니다.
     * <p>Author API의 내부 렌디션 프로세서가 처리하는 MIME(jpeg/png/webp/svg와 동영상)만 true입니다.
     * GIF 등 그 외 허용 이미지는 등록 시 즉시 {@code PROCESSED}로 두고 렌디션은 생략합니다(불필요한 실패 상태 방지).
     * 동영상은 WebP 사본 옵션과 무관하게 항상 처리 대상입니다(포스터·재생용 사본·메타데이터).</p>
     */
    public static boolean requiresAsyncRendition(String mimeType) {
        String m = normalizeMimeOrNull(mimeType);
        if (m == null) {
            return false;
        }
        return switch (m) {
            case "image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml",
                    "video/mp4", "video/webm", "video/quicktime" -> true;
            default -> false;
        };
    }

    /** 파일명 확장자가 MIME 규칙과 일치하는지 검사한다. */
    public static boolean isExtensionAllowed(String mimeType, String filename) {
        if (filename == null || filename.isBlank()) {
            return false;
        }
        String name = filename.trim().toLowerCase(Locale.ROOT);
        int dot = name.lastIndexOf('.');
        if (dot < 0 || dot == name.length() - 1) {
            return false;
        }
        String ext = name.substring(dot + 1);
        return ruleForMime(mimeType).map(r -> r.extensions().contains(ext)).orElse(false);
    }

    /** MIME·확장자·선언 크기를 한 번에 검사한다(업로드 URL 발급 단계). */
    public static boolean isUploadAllowed(String mimeType, String filename, long fileSize) {
        return isAllowedMime(mimeType)
                && isExtensionAllowed(mimeType, filename)
                && (fileSize <= 0 || isFileSizeAllowed(mimeType, fileSize));
    }

    /**
     * 실제 바이트 앞부분(매직 넘버)이 선언 MIME과 맞는지 검사한다.
     * 텍스트 계열(txt/csv/svg)은 NUL 바이트 부재와 SVG 루트 요소로 판정한다.
     */
    public static boolean matchesMagic(String mimeType, byte[] bytes) {
        String mime = normalizeMimeOrNull(mimeType);
        if (mime == null || bytes == null || bytes.length == 0) {
            return false;
        }
        return switch (mime) {
            case "image/jpeg" -> startsWith(bytes, 0xFF, 0xD8, 0xFF);
            case "image/png" -> startsWith(bytes, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A);
            case "image/gif" -> startsWithAscii(bytes, "GIF87a") || startsWithAscii(bytes, "GIF89a");
            case "image/webp" -> bytes.length >= 12
                    && startsWithAscii(bytes, "RIFF")
                    && "WEBP".equals(new String(bytes, 8, 4, java.nio.charset.StandardCharsets.US_ASCII));
            case "application/pdf" -> startsWithAscii(bytes, "%PDF-");
            case MIME_DOCX, MIME_XLSX, MIME_PPTX -> startsWith(bytes, 0x50, 0x4B, 0x03, 0x04);
            case "image/svg+xml" -> {
                String head = new String(bytes, 0, Math.min(bytes.length, 4096),
                        java.nio.charset.StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
                yield !head.contains("\u0000") && head.contains("<svg");
            }
            case "video/mp4", "video/quicktime" -> bytes.length >= 12
                    && "ftyp".equals(new String(bytes, 4, 4, java.nio.charset.StandardCharsets.US_ASCII));
            case "video/webm" -> startsWith(bytes, 0x1A, 0x45, 0xDF, 0xA3);
            case "text/plain", "text/csv" -> {
                boolean hasNul = false;
                for (int i = 0; i < Math.min(bytes.length, 8192); i++) {
                    if (bytes[i] == 0) { hasNul = true; break; }
                }
                yield !hasNul;
            }
            default -> false;
        };
    }

    private static boolean startsWith(byte[] bytes, int... prefix) {
        if (bytes.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if ((bytes[i] & 0xFF) != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    private static boolean startsWithAscii(byte[] bytes, String prefix) {
        if (bytes.length < prefix.length()) {
            return false;
        }
        for (int i = 0; i < prefix.length(); i++) {
            if (bytes[i] != (byte) prefix.charAt(i)) {
                return false;
            }
        }
        return true;
    }
}
