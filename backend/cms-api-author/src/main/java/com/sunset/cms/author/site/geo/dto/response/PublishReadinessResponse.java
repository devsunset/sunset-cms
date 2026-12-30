package com.sunset.cms.author.site.geo.dto.response;

import java.util.List;

/** GET /contents/{id}/publish-readiness. ready는 항상 true(차단 게이트 없음), issues는 SEO/GEO 경고. */
public record PublishReadinessResponse(
        long contentId,
        boolean ready,
        List<GeoIssueResponse> issues,
        String source) {
}
