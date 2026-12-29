package com.sunset.cms.author.log.export.dto.row;

import java.time.OffsetDateTime;

/**
 * ExportDownloadLogItemRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 ExportDownloadLogItemResponse로 변환해 내보낸다.
 */
public record ExportDownloadLogItemRow(
        Long id,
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
        String exportTypeLabel,
        String downloadModeLabel,
        String fileFormatLabel,
        String roleDisplayLabel,
        String clientIp,
        String userAgent,
        OffsetDateTime createdAt,
        Long durationMs,
        boolean success,
        String errorMessage) {}
