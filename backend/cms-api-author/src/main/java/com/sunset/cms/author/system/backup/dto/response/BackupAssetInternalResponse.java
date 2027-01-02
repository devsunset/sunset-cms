package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 백업 내보내기용 cms_asset 메타데이터 전체 행.
 * 파일 본체는 포함하지 않으며 fileKey가 가리키는 스토리지 오브젝트는 별도로 보관해야 한다.
 */
public record BackupAssetInternalResponse(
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
