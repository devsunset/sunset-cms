package com.sunset.cms.author.geo.dto.response;

import java.util.List;

/** POST /citations/import */
public record CitationImportResponse(
        int imported,
        int failed,
        List<CitationImportErrorResponse> errors) {
}
