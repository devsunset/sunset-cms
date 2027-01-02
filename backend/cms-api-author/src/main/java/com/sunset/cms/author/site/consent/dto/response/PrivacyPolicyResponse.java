package com.sunset.cms.author.site.consent.dto.response;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** 관리자 처리방침 응답. */
public record PrivacyPolicyResponse(
        int version,
        String title,
        String body,
        String bannerMessage,
        LocalDate effectiveAt,
        boolean published,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
