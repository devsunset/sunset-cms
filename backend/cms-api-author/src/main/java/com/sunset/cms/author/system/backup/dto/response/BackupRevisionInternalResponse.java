package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDateTime;
import java.util.Map;

/** 백업 내보내기용 cms_content_revision 전체 행. */
public record BackupRevisionInternalResponse(
        Long id,
        Long contentId,
        String title,
        String slug,
        Map<String, Object> metadata,
        Long contentTypeId,
        String workflowStatus,
        Integer version,
        LocalDateTime scheduledPublishAt,
        LocalDateTime expiresAt,
        LocalDateTime createdAt,
        String updatedBy,
        LocalDateTime updatedAt) {
}
