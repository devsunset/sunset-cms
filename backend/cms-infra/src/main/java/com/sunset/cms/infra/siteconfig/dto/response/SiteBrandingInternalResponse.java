package com.sunset.cms.infra.siteconfig.dto.response;

import java.time.OffsetDateTime;

/** cms_site_branding 단일 행 원본. NULL 항목은 환경변수·기본값으로 폴백한다. */
public record SiteBrandingInternalResponse(
        String siteName,
        String logoFileKey,
        String logoContentType,
        String faviconFileKey,
        String faviconContentType,
        String primaryColor,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
