package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** AI 생성 이력 항목(목록·승인·반려 응답) */
public record AiGenerationResponse(
        long generationId,
        Long contentId,
        String task,
        String status,
        String output,
        int tokensUsed,
        String provider,
        String model,
        String requestedBy,
        String approvedBy,
        OffsetDateTime approvedAt,
        String appliedTo,
        String appliedField,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
