package com.sunset.cms.author.asset.asset.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * AssetVersionInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetVersionInternalResponse(
        Long id,
        Long assetId,
        Integer versionNo,
        String fileKey,
        String originalName,
        String title,
        String description,
        String mimeType,
        Long fileSize,
        Integer width,
        Integer height,
        List<String> tags,
        String altText,
        String checksumSha256,
        Map<String, Object> technicalMetadata,
        LocalDateTime metadataUpdatedAt,
        String creatorTool,
        String approvalStatus,
        String processingState,
        Map<String, Object> customMetadata,
        String comment,
        LocalDateTime createdAt,
        String createdBy
) {}

