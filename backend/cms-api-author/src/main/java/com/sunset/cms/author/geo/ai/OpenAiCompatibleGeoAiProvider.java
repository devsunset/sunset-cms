package com.sunset.cms.author.geo.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.geo.exception.GeoApiException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * OpenAI 호환 Chat Completions 제공자.
 *
 * <p>환경 변수: {@code CMS_AI_BASE_URL}(예: https://api.openai.com/v1),
 * {@code CMS_AI_API_KEY}, {@code CMS_AI_MODEL},
 * {@code CMS_AI_PROVIDER}(표시명, 기본 openai-compatible),
 * {@code CMS_AI_MONTHLY_TOKEN_LIMIT}(기본 1,000,000),
 * {@code CMS_AI_TIMEOUT_SECONDS}(기본 60).
 * 키는 Authorization 헤더로만 쓰고 로그·예외 메시지·DB에 남기지 않는다.</p>
 */
@Component
@Slf4j
public class OpenAiCompatibleGeoAiProvider implements GeoAiProvider {

    static final long DEFAULT_MONTHLY_TOKEN_LIMIT = 1_000_000L;

    private final String baseUrl;
    private final String apiKey;
    private final String model;
    private final String provider;
    private final long monthlyTokenLimit;
    private final int timeoutSeconds;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public OpenAiCompatibleGeoAiProvider(
            @Value("${cms.geo.ai.base-url:${CMS_AI_BASE_URL:}}") String baseUrl,
            @Value("${cms.geo.ai.api-key:${CMS_AI_API_KEY:}}") String apiKey,
            @Value("${cms.geo.ai.model:${CMS_AI_MODEL:}}") String model,
            @Value("${cms.geo.ai.provider:${CMS_AI_PROVIDER:openai-compatible}}") String provider,
            @Value("${cms.geo.ai.monthly-token-limit:${CMS_AI_MONTHLY_TOKEN_LIMIT:1000000}}")
            long monthlyTokenLimit,
            @Value("${cms.geo.ai.timeout-seconds:${CMS_AI_TIMEOUT_SECONDS:60}}") int timeoutSeconds) {
        this.baseUrl = trim(baseUrl);
        this.apiKey = trim(apiKey);
        this.model = trim(model);
        this.provider = trim(provider).isBlank() ? "openai-compatible" : trim(provider);
        this.monthlyTokenLimit = monthlyTokenLimit > 0
                ? monthlyTokenLimit : DEFAULT_MONTHLY_TOKEN_LIMIT;
        this.timeoutSeconds = timeoutSeconds > 0 ? timeoutSeconds : 60;
    }

    @Override
    public boolean isConfigured() {
        return !baseUrl.isBlank() && !apiKey.isBlank() && !model.isBlank();
    }

    @Override
    public String providerName() {
        return isConfigured() ? provider : null;
    }

    @Override
    public String modelName() {
        return isConfigured() ? model : null;
    }

    @Override
    public long monthlyTokenLimit() {
        return monthlyTokenLimit;
    }

    @Override
    public GenerationResult generate(String task, String prompt, String sourceText) {
        if (!isConfigured()) {
            throw GeoApiException.aiNotConfigured();
        }
        String system = systemPrompt(task);
        String user = userPrompt(prompt, sourceText);
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "model", model,
                    "temperature", 0.3,
                    "messages", List.of(
                            Map.of("role", "system", "content", system),
                            Map.of("role", "user", "content", user))));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(chatCompletionsUrl(baseUrl)))
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                // 응답 본문에 키가 섞일 수 있어 상태 코드만 남긴다.
                log.warn("AI provider returned status {}", response.statusCode());
                throw GeoApiException.aiProviderFailed("제공자 응답 상태 " + response.statusCode());
            }
            return parseResponse(response.body(), system.length() + user.length());
        } catch (GeoApiException e) {
            throw e;
        } catch (IOException e) {
            log.warn("AI provider call failed: {}", e.getClass().getSimpleName());
            throw GeoApiException.aiProviderFailed("네트워크 오류가 발생했습니다.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw GeoApiException.aiProviderFailed("호출이 중단됐습니다.");
        }
    }

    GenerationResult parseResponse(String responseBody, int promptChars) {
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode content = root.path("choices").path(0).path("message").path("content");
            String output = content.isTextual() ? content.asText().trim() : "";
            if (output.isBlank()) {
                throw GeoApiException.aiProviderFailed("제공자 응답에 생성 내용이 없습니다.");
            }
            JsonNode totalTokens = root.path("usage").path("total_tokens");
            int tokens = totalTokens.isNumber()
                    ? totalTokens.asInt()
                    : estimateTokens(promptChars + output.length());
            return new GenerationResult(output, Math.max(tokens, 0));
        } catch (GeoApiException e) {
            throw e;
        } catch (IOException e) {
            throw GeoApiException.aiProviderFailed("제공자 응답을 해석할 수 없습니다.");
        }
    }

    /** usage 미제공 시 문자 수 기반 보수적 추정(한도 집계가 비지 않게). */
    static int estimateTokens(int chars) {
        return Math.max(1, (chars + 1) / 2);
    }

    static String chatCompletionsUrl(String baseUrl) {
        String base = baseUrl.trim().replaceAll("/+$", "");
        if (base.endsWith("/chat/completions")) {
            return base;
        }
        return base + "/chat/completions";
    }

    static String systemPrompt(String task) {
        String common = "당신은 금융 콘텐츠 편집 보조입니다. 출처가 확인되지 않은 수치·날짜를 "
                + "지어내지 말고, 원문에 없는 사실은 추가하지 마세요. 한국어로 작성하세요. ";
        return common + switch (task) {
            case "DRAFT" -> "주어진 주제와 원문으로 기사 초안을 소제목 구조로 작성하세요. "
                    + "마지막에 투자 유의·면책 문구를 포함하세요.";
            case "SUMMARY" -> "원문을 AI 인용에 적합한 80~200자 요약으로 작성하세요. 요약문만 출력하세요.";
            case "TITLE" -> "원문에 맞는 제목 후보를 한 줄로 하나만 출력하세요. 따옴표 없이 출력하세요.";
            case "FAQ" -> "원문 기반 FAQ를 JSON 배열로만 출력하세요. "
                    + "형식: [{\"question\":\"...\",\"answer\":\"...\"}] 3~5개.";
            default -> "요청을 수행하세요.";
        };
    }

    private static String userPrompt(String prompt, String sourceText) {
        StringBuilder sb = new StringBuilder();
        if (prompt != null && !prompt.isBlank()) {
            sb.append("[요청]\n").append(prompt.trim()).append("\n\n");
        }
        if (sourceText != null && !sourceText.isBlank()) {
            sb.append("[원문]\n").append(sourceText.trim());
        }
        return sb.toString().trim();
    }

    private static String trim(String s) {
        return s == null ? "" : s.trim();
    }
}
