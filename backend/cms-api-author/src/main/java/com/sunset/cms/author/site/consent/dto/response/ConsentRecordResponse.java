package com.sunset.cms.author.site.consent.dto.response;

import java.time.OffsetDateTime;

/**
 * 동의 기록 한 행. 방문자 키·IP는 해시 앞 12자리만 보여줘 원본 식별 없이
 * 같은 방문자의 기록인지 정도만 구분할 수 있게 한다.
 */
public record ConsentRecordResponse(
        long id,
        String visitorKeyHashPrefix,
        String action,
        int policyVersion,
        String ipHashPrefix,
        String userAgent,
        OffsetDateTime createdAt) {
}
