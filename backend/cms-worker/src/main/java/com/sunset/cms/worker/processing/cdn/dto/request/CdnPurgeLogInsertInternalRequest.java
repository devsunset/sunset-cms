package com.sunset.cms.worker.processing.cdn.dto.request;

/** cms_cdn_purge_log 적재용 내부 파라미터. urlsJson은 JSON 배열 문자열이다. */
public record CdnPurgeLogInsertInternalRequest(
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
        String requestedBy) {}
