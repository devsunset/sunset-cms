package com.sunset.cms.author.system.backup.dto.request;

/** cms_backup_history 적재 파라미터. */
public record BackupHistoryInsertInternalRequest(
        String action,
        String fileName,
        int contentCount,
        int assetCount,
        String checksumSha256,
        boolean success,
        String message,
        String actorUserId) {
}
