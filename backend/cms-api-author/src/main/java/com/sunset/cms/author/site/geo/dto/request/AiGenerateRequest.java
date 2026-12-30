package com.sunset.cms.author.site.geo.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** POST /ai/generate. prompt와 sourceText 중 최소 하나는 서비스에서 검증한다. */
public record AiGenerateRequest(
        @Positive Long contentId,
        @NotBlank
        @Pattern(regexp = "DRAFT|SUMMARY|TITLE|FAQ",
                message = "task는 DRAFT/SUMMARY/TITLE/FAQ 중 하나여야 합니다.")
        String task,
        @Size(max = 8000) String prompt,
        @Size(max = 50000) String sourceText) {
}
