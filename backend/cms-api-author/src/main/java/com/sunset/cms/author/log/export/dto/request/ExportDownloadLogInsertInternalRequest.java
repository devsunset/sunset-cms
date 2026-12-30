package com.sunset.cms.author.log.export.dto.request;

/**
 * ExportDownloadLogInsertInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ExportDownloadLogInsertInternalRequest(
        String exportType,
        String downloadMode,
        String reason,
        String fileFormat,
        long rowCount,
        Integer thresholdUsed,
        String filterSnapshotJson,
        Integer pageIndex,
        Integer pageSize,
        String userId,
        String username,
        String roleName,
        String clientIp,
        String userAgent,
        Long durationMs,
        boolean success,
        String errorMessage) {}
