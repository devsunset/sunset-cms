package com.sunset.cms.author.site.cdn.dto.response;

import java.time.OffsetDateTime;

/** cms_cdn_purge_log 조회 전용 모델. */
public record CdnPurgeLogInternalResponse(
        Long id,
        Long targetId,
        String targetName,
        String eventType,
        Long contentId,
        String deliveryId,
        String urlsJson,
        boolean success,
        int attempts,
        Integer httpStatus,
        String errorMessage,
        long elapsedMs,
        String requestedBy,
        OffsetDateTime createdAt) {}
