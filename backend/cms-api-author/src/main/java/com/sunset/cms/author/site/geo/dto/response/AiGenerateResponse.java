package com.sunset.cms.author.site.geo.dto.response;

/** POST /ai/generate */
public record AiGenerateResponse(
        long generationId,
        String status,
        String output,
        int tokensUsed) {
}
