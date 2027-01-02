package com.sunset.cms.infra.siteconfig.dto.response;

import java.time.OffsetDateTime;

/** cms_site_feature_setting 한 행. */
public record SiteFeatureSettingInternalResponse(
        String featureCode,
        boolean enabled,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
