package com.sunset.cms.author.site.geo.ai;

/**
 * AI 글쓰기 제공자 추상화. 기본 구현은 OpenAI 호환 Chat Completions
 * 엔드포인트이며, 설정은 환경 변수로만 주입한다(키를 코드/DB에 저장하지 않음).
 */
public interface GeoAiProvider {

    /** base URL·API 키·모델이 모두 설정됐는지. */
    boolean isConfigured();

    /** 제공자 표시명(미설정 시 null). */
    String providerName();

    /** 모델명(미설정 시 null). */
    String modelName();

    /** 월 토큰 한도. 0 이하면 무제한으로 해석하지 않고 기본 한도를 쓴다. */
    long monthlyTokenLimit();

    /**
     * 생성 호출. 미설정 상태에서는 호출하지 않으며(서비스가 먼저 거부),
     * 실패 시 {@code GeoApiException}(GEO-AI-003)을 던진다.
     */
    GenerationResult generate(String task, String prompt, String sourceText);

    /** 생성 결과. tokensUsed는 제공자 usage 기준, 없으면 추정값이다. */
    record GenerationResult(String output, int tokensUsed) {
    }
}
