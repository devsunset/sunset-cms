package com.sunset.cms.author.geo.dto.response;

/** POST /ai/generate */
public record AiGenerateResponse(
        long generationId,
        String status,
        String output,
        int tokensUsed) {
}
