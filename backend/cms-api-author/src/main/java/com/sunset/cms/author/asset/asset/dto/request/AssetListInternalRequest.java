package com.sunset.cms.author.asset.asset.dto.request;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * AssetListInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetListInternalRequest(
        String groupCodeFilter,
        String deptCode,
        String year,
        String month,
        String day,
        String q,
        String mimeType,
        String fileType,
        String approvalStatus,
        Long uploadedBy,
        LocalDate uploadedDateFrom,
        LocalDate uploadedDateToExclusive,
        OffsetDateTime createdAtFrom,
        OffsetDateTime createdAtTo,
        OffsetDateTime modifiedAtFrom,
        OffsetDateTime modifiedAtTo,
        String sortBy,
        String sortDir,
        Long categoryId
) {}

