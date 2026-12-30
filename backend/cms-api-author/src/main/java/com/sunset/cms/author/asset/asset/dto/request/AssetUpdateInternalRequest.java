package com.sunset.cms.author.asset.asset.dto.request;

import java.util.List;
import java.util.Map;

/**
 * AssetUpdateInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetUpdateInternalRequest(
        long id,
        String altText,
        List<String> tags,
        String title,
        String description,
        String checksumSha256,
        Map<String, Object> technicalMetadata,
        String creatorTool,
        String approvalStatus,
        String processingState,
        Map<String, Object> customMetadata,
        String lastModifiedBy,
        Long categoryId
) {}
