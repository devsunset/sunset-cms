package com.sunset.cms.author.site.geo.dto.response;

import java.util.List;
import java.util.Map;

/** GET /contents/{id}/jsonld */
public record JsonLdResponse(
        long contentId,
        String schemaType,
        Map<String, Object> jsonLd,
        List<GeoIssueResponse> warnings,
        boolean valid,
        String source) {
}
