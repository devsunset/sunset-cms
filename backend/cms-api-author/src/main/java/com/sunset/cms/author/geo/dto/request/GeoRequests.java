package com.sunset.cms.author.geo.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/**
 * GEO API 요청 DTO 모음. 베이스 {@code /api/admin/geo} 계약 필드를 고정한다.
 */
public final class GeoRequests {

    private GeoRequests() {
    }

    /** POST/PUT /citation-queries */
    public record CitationQueryRequest(
            @NotBlank
            @Pattern(regexp = "CHATGPT|PERPLEXITY|GEMINI|CLAUDE|OTHER",
                    message = "engine은 CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER 중 하나여야 합니다.")
            String engine,
            @NotBlank @Size(max = 2000) String queryText,
            @Positive Long contentId,
            Boolean active) {
    }

    /** POST /citations */
    public record CitationRecordRequest(
            @NotBlank
            @Pattern(regexp = "CHATGPT|PERPLEXITY|GEMINI|CLAUDE|OTHER",
                    message = "engine은 CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER 중 하나여야 합니다.")
            String engine,
            @NotBlank @Size(max = 2000) String queryText,
            @Positive Long contentId,
            Boolean cited,
            @Size(max = 2048) String citedUrl,
            OffsetDateTime checkedAt,
            @Size(max = 2000) String note,
            @Positive Long citationQueryId) {
    }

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
}
