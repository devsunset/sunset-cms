package com.sunset.cms.author.system.backup.dto.request;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** 복원 시 cms_asset 메타데이터 쓰기 파라미터. */
public record BackupAssetWriteRequest(
        Long id,
        Long groupId,
        Long categoryId,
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
        Integer currentVersionNo,
        String lastModifiedBy,
        Map<String, Object> customMetadata,
        String uploadedBy,
        LocalDate uploadedDate,
        Boolean deleted,
        LocalDateTime deletedAt,
        String deletedBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
