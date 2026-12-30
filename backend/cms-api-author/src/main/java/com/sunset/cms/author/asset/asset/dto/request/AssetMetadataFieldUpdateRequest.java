package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * AssetMetadataFieldUpdateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetMetadataFieldUpdateRequest(
        @Size(max = 32, message = "tabKey는 32자 이하여야 합니다.")
        String tabKey,

        @Size(max = 255, message = "label은 255자 이하여야 합니다.")
        String label,

        @Size(max = 32, message = "fieldType은 32자 이하여야 합니다.")
        String fieldType,

        Boolean required,

        Boolean readOnly,

        List<String> enumValues,

        @Size(max = 255, message = "placeholder는 255자 이하여야 합니다.")
        String placeholder,

        String helpText,

        Integer sortOrder,

        Boolean enabled
) {}
