package com.sunset.cms.author.system.backup.dto.request;

import java.time.LocalDateTime;
import java.util.Map;

/** 복원 시 cms_content 마스터 쓰기 파라미터. activeRevisionId는 리비전 적용 후 별도로 맞춘다. */
public record BackupContentWriteRequest(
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
        LocalDateTime expiresAt,
        LocalDateTime deletedAt,
        String deletedBy,
        String createdBy,
        LocalDateTime createdAt,
        String updatedBy,
        LocalDateTime updatedAt) {
}
