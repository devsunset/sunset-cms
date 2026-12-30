package com.sunset.cms.worker.processing.citation.provider;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * worker 인용 자동 확인 제공자 추상화(author와 동일 정책).
 *
 * <p>엔진 공식 API를 직접 호출한다. 엔진별 키
 * ({@code CMS_GEO_CITATION_<ENGINE>_API_KEY})와 인용 판정 기준 도메인
 * ({@code CMS_GEO_CITATION_SITE_DOMAIN})이 모두 설정된 엔진만 자동
 * 확인한다. 기준 도메인이 없으면 인용 여부를 판정할 수 없으므로 수동
 * 모드로 남는다(가짜 데이터 금지). 모델·엔드포인트는
 * {@code CMS_GEO_CITATION_<ENGINE>_MODEL} /
 * {@code CMS_GEO_CITATION_<ENGINE>_BASE_URL}로 바꿀 수 있다.</p>
 */
public interface GeoCitationCheckProvider {

    boolean isConfigured(String engine);

    boolean supportsAutoCheck(String engine);

    CitationCheckResult check(String engine, String queryText, Long contentId);

    record CitationCheckResult(boolean cited, String citedUrl, OffsetDateTime checkedAt, String note) {
    }

    /** 엔진 공식 API 기반 자동 확인 구현. */
    @Component
    class HttpGeoCitationCheckProvider implements GeoCitationCheckProvider {

        private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s\\\"')\\]]+");

        private final String chatgptKey;
        private final String perplexityKey;
        private final String geminiKey;
        private final String claudeKey;
        private final String siteDomain;
        private final String chatgptModel;
        private final String perplexityModel;
        private final String geminiModel;
        private final String claudeModel;
        private final String chatgptBaseUrl;
        private final String perplexityBaseUrl;
        private final String geminiBaseUrl;
        private final String claudeBaseUrl;
        private final HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();

        public HttpGeoCitationCheckProvider(
                @Value("${cms.geo.citation.chatgpt.api-key:${CMS_GEO_CITATION_CHATGPT_API_KEY:}}") String chatgptKey,
                @Value("${cms.geo.citation.perplexity.api-key:${CMS_GEO_CITATION_PERPLEXITY_API_KEY:}}") String perplexityKey,
                @Value("${cms.geo.citation.gemini.api-key:${CMS_GEO_CITATION_GEMINI_API_KEY:}}") String geminiKey,
                @Value("${cms.geo.citation.claude.api-key:${CMS_GEO_CITATION_CLAUDE_API_KEY:}}") String claudeKey,
                @Value("${cms.geo.citation.site-domain:${CMS_GEO_CITATION_SITE_DOMAIN:}}") String siteDomain,
                @Value("${cms.geo.citation.chatgpt.model:${CMS_GEO_CITATION_CHATGPT_MODEL:gpt-4o-mini}}") String chatgptModel,
                @Value("${cms.geo.citation.perplexity.model:${CMS_GEO_CITATION_PERPLEXITY_MODEL:sonar}}") String perplexityModel,
                @Value("${cms.geo.citation.gemini.model:${CMS_GEO_CITATION_GEMINI_MODEL:gemini-2.0-flash}}") String geminiModel,
                @Value("${cms.geo.citation.claude.model:${CMS_GEO_CITATION_CLAUDE_MODEL:claude-3-5-haiku-latest}}") String claudeModel,
                @Value("${cms.geo.citation.chatgpt.base-url:${CMS_GEO_CITATION_CHATGPT_BASE_URL:https://api.openai.com/v1}}") String chatgptBaseUrl,
                @Value("${cms.geo.citation.perplexity.base-url:${CMS_GEO_CITATION_PERPLEXITY_BASE_URL:https://api.perplexity.ai}}") String perplexityBaseUrl,
                @Value("${cms.geo.citation.gemini.base-url:${CMS_GEO_CITATION_GEMINI_BASE_URL:https://generativelanguage.googleapis.com/v1beta/openai}}") String geminiBaseUrl,
                @Value("${cms.geo.citation.claude.base-url:${CMS_GEO_CITATION_CLAUDE_BASE_URL:https://api.anthropic.com/v1}}") String claudeBaseUrl) {
            this.chatgptKey = chatgptKey;
            this.perplexityKey = perplexityKey;
            this.geminiKey = geminiKey;
            this.claudeKey = claudeKey;
            this.siteDomain = siteDomain;
            this.chatgptModel = chatgptModel;
            this.perplexityModel = perplexityModel;
            this.geminiModel = geminiModel;
            this.claudeModel = claudeModel;
            this.chatgptBaseUrl = chatgptBaseUrl;
            this.perplexityBaseUrl = perplexityBaseUrl;
            this.geminiBaseUrl = geminiBaseUrl;
            this.claudeBaseUrl = claudeBaseUrl;
        }

        @Override
        public boolean isConfigured(String engine) {
            String key = keyOf(engine);
            return key != null && !key.isBlank();
        }

        @Override
        public boolean supportsAutoCheck(String engine) {
            return isConfigured(engine) && siteDomain != null && !siteDomain.isBlank();
        }

        @Override
        public CitationCheckResult check(String engine, String queryText, Long contentId) {
            if (!supportsAutoCheck(engine)) {
                throw new UnsupportedOperationException(
                        "인용 자동 확인이 설정되지 않았습니다(엔진 키와 CMS_GEO_CITATION_SITE_DOMAIN 필요): " + engine);
            }
            String answer = callEngine(engine, queryText);
            Matcher matcher = URL_PATTERN.matcher(answer);
            String citedUrl = null;
            while (matcher.find()) {
                String url = matcher.group();
                if (url.contains(siteDomain)) {
                    citedUrl = url;
                    break;
                }
            }
            return new CitationCheckResult(citedUrl != null, citedUrl, OffsetDateTime.now(),
                    citedUrl != null ? "엔진 응답에 사이트 도메인 인용이 있습니다." : "엔진 응답에 사이트 도메인 인용이 없습니다.");
        }

        private String keyOf(String engine) {
            return switch (engine == null ? "" : engine) {
                case "CHATGPT" -> chatgptKey;
                case "PERPLEXITY" -> perplexityKey;
                case "GEMINI" -> geminiKey;
                case "CLAUDE" -> claudeKey;
                default -> "";
            };
        }

        private String modelOf(String engine) {
            return switch (engine) {
                case "CHATGPT" -> chatgptModel;
                case "PERPLEXITY" -> perplexityModel;
                case "GEMINI" -> geminiModel;
                case "CLAUDE" -> claudeModel;
                default -> throw new IllegalArgumentException("지원하지 않는 엔진: " + engine);
            };
        }

        private String baseUrlOf(String engine) {
            return switch (engine) {
                case "CHATGPT" -> chatgptBaseUrl;
                case "PERPLEXITY" -> perplexityBaseUrl;
                case "GEMINI" -> geminiBaseUrl;
                case "CLAUDE" -> claudeBaseUrl;
                default -> throw new IllegalArgumentException("지원하지 않는 엔진: " + engine);
            };
        }

        private String callEngine(String engine, String queryText) {
            String prompt = queryText + "\n\nAnswer with sources. Include the full URL of every source you cite.";
            boolean claude = "CLAUDE".equals(engine);
            String url = baseUrlOf(engine) + (claude ? "/messages" : "/chat/completions");
            String body = claude
                    ? "{\"model\":\"" + escape(modelOf(engine)) + "\",\"max_tokens\":1024,\"messages\":[{\"role\":\"user\",\"content\":\"" + escape(prompt) + "\"}]}"
                    : "{\"model\":\"" + escape(modelOf(engine)) + "\",\"messages\":[{\"role\":\"user\",\"content\":\"" + escape(prompt) + "\"}]}";
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
            if (claude) {
                builder.header("x-api-key", keyOf(engine)).header("anthropic-version", "2023-06-01");
            } else {
                builder.header("Authorization", "Bearer " + keyOf(engine));
            }
            try {
                HttpResponse<String> response = httpClient.send(builder.build(),
                        HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                if (response.statusCode() < 200 || response.statusCode() >= 300) {
                    throw new IllegalStateException("엔진 API 호출 실패: HTTP " + response.statusCode());
                }
                return response.body();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("엔진 API 호출이 중단되었습니다.", e);
            } catch (java.io.IOException e) {
                throw new IllegalStateException("엔진 API 호출에 실패했습니다.", e);
            }
        }

        private String escape(String value) {
            return value.replace("\\", "\\\\").replace("\"", "\\\"")
                    .replace("\n", "\\n").replace("\r", "\\r").replace("\t", "\\t");
        }
    }
}
