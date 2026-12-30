package com.sunset.cms.author.site.geo.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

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
