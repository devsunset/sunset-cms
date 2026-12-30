package com.sunset.cms.author.site.geo.dto.response;

/** GET /ai/status. 미설정 시 provider/model은 null이다(가짜 표시 금지). */
public record AiStatusResponse(
        boolean configured,
        String provider,
        String model,
        long monthlyTokenLimit,
        long monthlyTokensUsed) {
}
