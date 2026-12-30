package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * AssetBulkTagsRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetBulkTagsRequest(
        @NotEmpty(message = "ids는 비어 있을 수 없습니다.")
        List<@Positive(message = "ids는 양수여야 합니다.") Long> ids,
        @NotEmpty(message = "tags는 비어 있을 수 없습니다.")
        List<@Size(max = 100, message = "태그는 100자 이내여야 합니다.") String> tags
) {}
