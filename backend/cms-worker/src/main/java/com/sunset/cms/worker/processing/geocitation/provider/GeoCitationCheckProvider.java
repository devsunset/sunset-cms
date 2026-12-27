package com.sunset.cms.worker.processing.geocitation.provider;

import java.time.OffsetDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * worker 인용 자동 확인 제공자 추상화(author의 GeoCitationProvider와 동일 정책).
 *
 * <p>엔진별 공식 API 연동은 약관·비용 정책 결정이 선행돼야 하므로 기본
 * 구현은 수동 모드다. 환경 변수 키
 * ({@code CMS_GEO_CITATION_CHATGPT_API_KEY} 등)가 주입돼도 실제 클라이언트가
 * 구현되기 전에는 인용 결과를 만들지 않는다(가짜 데이터 금지).</p>
 */
public interface GeoCitationCheckProvider {

    boolean isConfigured(String engine);

    boolean supportsAutoCheck(String engine);

    CitationCheckResult check(String engine, String queryText, Long contentId);

    record CitationCheckResult(boolean cited, String citedUrl, OffsetDateTime checkedAt, String note) {
    }

    /** 수동 모드 기본 구현. */
    @Component
    class ManualGeoCitationCheckProvider implements GeoCitationCheckProvider {

        private final String chatgptKey;
        private final String perplexityKey;
        private final String geminiKey;
        private final String claudeKey;

        public ManualGeoCitationCheckProvider(
                @Value("${cms.geo.citation.chatgpt.api-key:${CMS_GEO_CITATION_CHATGPT_API_KEY:}}")
                String chatgptKey,
                @Value("${cms.geo.citation.perplexity.api-key:${CMS_GEO_CITATION_PERPLEXITY_API_KEY:}}")
                String perplexityKey,
                @Value("${cms.geo.citation.gemini.api-key:${CMS_GEO_CITATION_GEMINI_API_KEY:}}")
                String geminiKey,
                @Value("${cms.geo.citation.claude.api-key:${CMS_GEO_CITATION_CLAUDE_API_KEY:}}")
                String claudeKey) {
            this.chatgptKey = chatgptKey;
            this.perplexityKey = perplexityKey;
            this.geminiKey = geminiKey;
            this.claudeKey = claudeKey;
        }

        @Override
        public boolean isConfigured(String engine) {
            String key = switch (engine == null ? "" : engine) {
                case "CHATGPT" -> chatgptKey;
                case "PERPLEXITY" -> perplexityKey;
                case "GEMINI" -> geminiKey;
                case "CLAUDE" -> claudeKey;
                default -> "";
            };
            return key != null && !key.isBlank();
        }

        @Override
        public boolean supportsAutoCheck(String engine) {
            return false;
        }

        @Override
        public CitationCheckResult check(String engine, String queryText, Long contentId) {
            throw new UnsupportedOperationException(
                    "인용 자동 확인 클라이언트가 아직 구현되지 않았습니다(수동 모드): " + engine);
        }
    }
}
