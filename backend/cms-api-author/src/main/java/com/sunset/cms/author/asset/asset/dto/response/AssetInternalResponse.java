package com.sunset.cms.author.asset.asset.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * AssetInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AssetResponse로 변환해 내보낸다.
 */
public record AssetInternalResponse(
        Long id,
        String groupCode,
        String deptCode,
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
        String lastModifiedBy,
        Map<String, Object> customMetadata,
        String uploadedBy,
        LocalDate uploadedDate,
        Boolean deleted,
        LocalDateTime deletedAt,
        String deletedBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Long categoryId,
        String categoryName) {}
