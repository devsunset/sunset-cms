package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDateTime;
import java.util.Map;

/** 백업 내보내기용 cms_content 마스터 전체 행. */
public record BackupContentInternalResponse(
        Long id,
        String title,
        String slug,
        Map<String, Object> metadata,
        String serviceStatus,
        Integer version,
        LocalDateTime publishedAt,
        Long siteNodeId,
        String authorId,
        Long contentTypeId,
        Long activeRevisionId,
        LocalDateTime expiresAt,
        LocalDateTime deletedAt,
        String deletedBy,
        String createdBy,
        LocalDateTime createdAt,
        String updatedBy,
        LocalDateTime updatedAt) {
}
