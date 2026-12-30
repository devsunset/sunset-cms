package com.sunset.cms.author.asset.asset.rendition;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
/**
 * RenditionEnginePolicyTest 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */

class RenditionEnginePolicyTest {

    @Test
    void explicitEngineWins() {
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine("cwebp", "libwebp"))
                .isEqualTo(RenditionEnginePolicy.ENGINE_CWEBP);
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine("java", "libwebp"))
                .isEqualTo(RenditionEnginePolicy.ENGINE_JAVA);
    }

    @Test
    void explicitLibwebpAliasMapsToCwebp() {
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine("libwebp", ""))
                .isEqualTo(RenditionEnginePolicy.ENGINE_CWEBP);
    }

    @Test
    void legacyLibwebpMapsToCwebpWhenRenditionEngineUnset() {
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine("", "libwebp"))
                .isEqualTo(RenditionEnginePolicy.ENGINE_CWEBP);
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine(null, "twelvemonkeys"))
                .isEqualTo(RenditionEnginePolicy.ENGINE_CWEBP);
    }

    @Test
    void defaultJavaWhenBothUnset() {
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine("", ""))
                .isEqualTo(RenditionEnginePolicy.ENGINE_JAVA);
        assertThat(RenditionEnginePolicy.resolvePrimaryEngine(null, null))
                .isEqualTo(RenditionEnginePolicy.ENGINE_JAVA);
    }

    @Test
    void fallbackAlternates() {
        assertThat(RenditionEnginePolicy.fallbackEngine(RenditionEnginePolicy.ENGINE_JAVA))
                .isEqualTo(RenditionEnginePolicy.ENGINE_CWEBP);
        assertThat(RenditionEnginePolicy.fallbackEngine(RenditionEnginePolicy.ENGINE_CWEBP))
                .isEqualTo(RenditionEnginePolicy.ENGINE_JAVA);
    }

    @Test
    void unsupportedExplicitThrows() {
        assertThatThrownBy(() -> RenditionEnginePolicy.resolvePrimaryEngine("ffmpeg", ""))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> RenditionEnginePolicy.resolvePrimaryEngine("", "unknown"))
                .isInstanceOf(IllegalStateException.class);
    }
}
