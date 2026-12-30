package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;

/** AI 생성 이력 행. */
public record AiGenerationInternalResponse(
        Long id,
        Long contentId,
        String task,
        String status,
        String prompt,
        String sourceText,
        String output,
        String provider,
        String model,
        Integer tokensUsed,
        String requestedBy,
        String approvedBy,
        OffsetDateTime approvedAt,
        String appliedTo,
        String appliedField,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
