package com.sunset.cms.author.site.cdn.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/** CDN purge 발송 이력 화면 응답. */
public record CdnPurgeLogResponse(
        Long id,
        Long targetId,
        String targetName,
        String eventType,
        Long contentId,
        String deliveryId,
        List<String> urls,
        boolean success,
        int attempts,
        Integer httpStatus,
        String errorMessage,
        long elapsedMs,
        String requestedBy,
        OffsetDateTime createdAt) {

    /** 내부 행을 화면 응답으로 변환한다. */
    public static CdnPurgeLogResponse from(CdnPurgeLogInternalResponse row, List<String> urls) {
        return new CdnPurgeLogResponse(
                row.id(), row.targetId(), row.targetName(), row.eventType(), row.contentId(),
                row.deliveryId(), urls == null ? List.of() : urls, row.success(),
                row.attempts(), row.httpStatus(), row.errorMessage(), row.elapsedMs(),
                row.requestedBy(), row.createdAt());
    }
}
