package com.sunset.cms.infra.siteconfig.dto.response;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** cms_privacy_policy 단일 행 원본. */
public record PrivacyPolicyInternalResponse(
        int version,
        String title,
        String body,
        String bannerMessage,
        LocalDate effectiveAt,
        boolean published,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
