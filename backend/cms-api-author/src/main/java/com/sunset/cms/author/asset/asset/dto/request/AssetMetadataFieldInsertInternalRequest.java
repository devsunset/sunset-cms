package com.sunset.cms.author.asset.asset.dto.request;

import java.util.List;

/**
 * AssetMetadataFieldInsertInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetMetadataFieldInsertInternalRequest(
        long schemaId,
        String tabKey,
        String fieldKey,
        String label,
        String fieldType,
        boolean required,
        boolean readOnly,
        List<String> enumValues,
        String placeholder,
        String helpText,
        int sortOrder,
        boolean enabled,
        String createdBy
) {}
