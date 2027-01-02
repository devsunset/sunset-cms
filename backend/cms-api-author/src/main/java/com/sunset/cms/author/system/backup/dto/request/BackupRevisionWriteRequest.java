package com.sunset.cms.author.system.backup.dto.request;

import java.time.LocalDateTime;
import java.util.Map;

/** 복원 시 cms_content_revision 쓰기 파라미터. */
public record BackupRevisionWriteRequest(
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
