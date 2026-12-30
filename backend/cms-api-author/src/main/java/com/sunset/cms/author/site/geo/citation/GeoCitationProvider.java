package com.sunset.cms.author.site.geo.citation;

import java.time.OffsetDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * AI 엔진 인용 확인 제공자 추상화.
 *
 * <p>엔진별 공식 API 연동은 약관·비용 정책 결정이 선행돼야 하므로,
 * 현재 기본 구현은 수동 모드다: 환경 변수 키
 * ({@code CMS_GEO_CITATION_CHATGPT_API_KEY} 등)가 있어도 실제 엔진
 * 클라이언트가 구현되기 전에는 인용 결과를 만들지 않는다(가짜 데이터 금지).
 * 연동 시 이 인터페이스를 구현하는 빈을 추가하고 worker 잡과 공유한다.</p>
 */
public interface GeoCitationProvider {

    /** 해당 엔진의 API 키가 주입돼 있는지. */
    boolean isConfigured(String engine);

    /** 실제 엔진 클라이언트가 구현돼 자동 확인이 가능한지. */
    boolean supportsAutoCheck(String engine);

    /**
     * 질의 1건 인용 확인. 자동 확인 미지원이면 예외를 던진다.
     * 호출자는 결과를 cms_geo_citation_record(source=PROVIDER)에 적재한다.
     */
    CitationCheckResult check(String engine, String queryText, Long contentId);

    /** 인용 확인 결과. */
    record CitationCheckResult(boolean cited, String citedUrl, OffsetDateTime checkedAt, String note) {
    }

    /**
     * 수동 모드 기본 구현. 키 존재 여부만 보고하고 자동 확인은 하지 않는다.
     * 인용 기록은 화면 입력(MANUAL)과 CSV 가져오기(CSV_IMPORT)로 쌓는다.
     */
    @Component
    class ManualGeoCitationProvider implements GeoCitationProvider {

        private final String chatgptKey;
        private final String perplexityKey;
        private final String geminiKey;
        private final String claudeKey;

        public ManualGeoCitationProvider(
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
