package com.sunset.cms.author.geo.dto.response;

import java.util.List;

/** GET /citations/dashboard */
public record CitationDashboardResponse(
        long totalChecks,
        long totalCitations,
        double citationRate,
        List<CitationEngineStatResponse> byEngine,
        List<CitationDayStatResponse> byDay) {


}
