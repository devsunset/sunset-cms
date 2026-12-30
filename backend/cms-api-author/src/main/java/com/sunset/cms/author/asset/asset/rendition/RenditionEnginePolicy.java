package com.sunset.cms.author.asset.asset.rendition;

import java.util.Locale;

/**
 * RenditionEnginePolicy 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class RenditionEnginePolicy {

    public static final String ENGINE_JAVA = "java";
    public static final String ENGINE_CWEBP = "cwebp";

    private RenditionEnginePolicy() {}

    /**
     * @param renditionEngine {@code cms.assets.rendition.engine} (비어 있으면 레거시만 참고)
     * @param legacyWebpEngine {@code cms.assets.rendition.webp.engine} (레거시; libwebp/twelvemonkeys → cwebp)
     * @return {@link #ENGINE_JAVA} 또는 {@link #ENGINE_CWEBP}
     */
    public static String resolvePrimaryEngine(String renditionEngine, String legacyWebpEngine) {
        String explicit = renditionEngine == null ? null : renditionEngine.trim();
        if (explicit != null && !explicit.isEmpty()) {
            String e = explicit.toLowerCase(Locale.ROOT);
            if (ENGINE_JAVA.equals(e) || ENGINE_CWEBP.equals(e)) {
                return e;
            }
            if ("libwebp".equals(e)) {
                return ENGINE_CWEBP;
            }
            throw new IllegalStateException("unsupported cms.assets.rendition.engine: " + explicit);
        }
        String leg = legacyWebpEngine == null ? "" : legacyWebpEngine.trim();
        if (leg.isEmpty()) {
            return ENGINE_JAVA;
        }
        String l = leg.toLowerCase(Locale.ROOT);
        if ("libwebp".equals(l) || "twelvemonkeys".equals(l)) {
            return ENGINE_CWEBP;
        }
        if (ENGINE_JAVA.equals(l)) {
            return ENGINE_JAVA;
        }
        throw new IllegalStateException("unsupported cms.assets.rendition.webp.engine: " + leg);
    }

    public static String fallbackEngine(String primary) {
        return ENGINE_JAVA.equals(primary) ? ENGINE_CWEBP : ENGINE_JAVA;
    }
}
