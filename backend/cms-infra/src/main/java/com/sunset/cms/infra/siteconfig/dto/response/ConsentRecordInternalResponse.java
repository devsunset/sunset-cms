package com.sunset.cms.infra.siteconfig.dto.response;

import java.time.OffsetDateTime;

/** cms_consent_record 한 행. 방문자 키·IP는 해시만 담긴다. */
public record ConsentRecordInternalResponse(
        long id,
        String visitorKeyHash,
        String action,
        int policyVersion,
        String ipHash,
        String userAgent,
        OffsetDateTime createdAt) {
}
