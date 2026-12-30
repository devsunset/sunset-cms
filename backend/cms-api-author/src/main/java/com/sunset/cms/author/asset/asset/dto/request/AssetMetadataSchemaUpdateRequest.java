package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Size;

/**
 * AssetMetadataSchemaUpdateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetMetadataSchemaUpdateRequest(
        @Size(max = 255, message = "title은 255자 이하여야 합니다.")
        String title,

        String description,

        @Size(max = 100, message = "mimeExact는 100자 이하여야 합니다.")
        String mimeExact,

        @Size(max = 100, message = "mimePrefix는 100자 이하여야 합니다.")
        String mimePrefix,

        Boolean enabled,

        @Max(value = 1_000_000, message = "version 값이 너무 큽니다.")
        Integer version
) {}
