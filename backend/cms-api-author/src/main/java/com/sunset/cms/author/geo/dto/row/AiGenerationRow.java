package com.sunset.cms.author.geo.dto.row;

import java.time.OffsetDateTime;

/** AI 생성 이력 행. */
public record AiGenerationRow(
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
