package com.sunset.cms.author.log.export.dto.response;

import com.sunset.cms.author.log.export.dto.row.ExportDownloadLogItemRow;

import java.util.List;

import java.time.OffsetDateTime;

/**
 * ExportDownloadLogItemResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ExportDownloadLogItemResponse(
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
        String errorMessage) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static ExportDownloadLogItemResponse from(ExportDownloadLogItemRow row) {
        return row == null ? null : new ExportDownloadLogItemResponse(row.id(), row.exportType(), row.downloadMode(), row.reason(), row.fileFormat(), row.rowCount(), row.thresholdUsed(), row.filterSnapshotJson(), row.pageIndex(), row.pageSize(), row.userId(), row.username(), row.roleName(), row.exportTypeLabel(), row.downloadModeLabel(), row.fileFormatLabel(), row.roleDisplayLabel(), row.clientIp(), row.userAgent(), row.createdAt(), row.durationMs(), row.success(), row.errorMessage());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<ExportDownloadLogItemResponse> fromList(List<ExportDownloadLogItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(ExportDownloadLogItemResponse::from).toList();
    }

}
