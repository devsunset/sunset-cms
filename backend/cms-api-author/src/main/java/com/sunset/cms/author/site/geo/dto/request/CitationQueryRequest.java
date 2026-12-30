package com.sunset.cms.author.site.geo.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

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
