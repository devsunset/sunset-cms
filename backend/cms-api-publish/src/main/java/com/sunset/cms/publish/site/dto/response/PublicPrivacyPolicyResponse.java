package com.sunset.cms.publish.site.dto.response;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** 공개 개인정보 처리방침. 공개(published) 상태일 때만 반환된다. */
public record PublicPrivacyPolicyResponse(
        int version,
        String title,
        String body,
        LocalDate effectiveAt,
        OffsetDateTime updatedAt) {
}
