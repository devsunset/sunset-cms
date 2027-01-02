package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDateTime;

/** cms_backup_history 행. */
public record BackupHistoryInternalResponse(
        Long id,
        String action,
        String fileName,
        Integer contentCount,
        Integer assetCount,
        String checksumSha256,
        Boolean success,
        String message,
        String actorUserId,
        String actorUsername,
        LocalDateTime createdAt) {
}
