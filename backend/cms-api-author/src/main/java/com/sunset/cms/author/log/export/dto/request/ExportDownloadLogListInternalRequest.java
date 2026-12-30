package com.sunset.cms.author.log.export.dto.request;

import java.time.OffsetDateTime;

/**
 * ExportDownloadLogListInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ExportDownloadLogListInternalRequest(
        Long id,
        String exportType,
        Boolean success,
        String userId,
        String downloadMode,
        String fileFormat,
        Long rowCountEq,
        Integer thresholdMin,
        Integer thresholdMax,
        String reasonContains,
        String usernameContains,
        String roleNameContains,
        String filterSnapshotContains,
        OffsetDateTime from,
        OffsetDateTime to,
        String sortBy,
        String sortDir,
        int page,
        int size) {}

