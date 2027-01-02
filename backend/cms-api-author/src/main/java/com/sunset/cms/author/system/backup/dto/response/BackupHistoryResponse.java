package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDateTime;

/** 백업·복원 실행 이력 응답. */
public record BackupHistoryResponse(
        Long id,
        String action,
        String fileName,
        int contentCount,
        int assetCount,
        String checksumSha256,
        boolean success,
        String message,
        String actorUserId,
        String actorUsername,
        LocalDateTime createdAt) {

    public static BackupHistoryResponse from(BackupHistoryInternalResponse row) {
        return new BackupHistoryResponse(
                row.id(), row.action(), row.fileName(),
                row.contentCount() != null ? row.contentCount() : 0,
                row.assetCount() != null ? row.assetCount() : 0,
                row.checksumSha256(),
                Boolean.TRUE.equals(row.success()),
                row.message(), row.actorUserId(), row.actorUsername(), row.createdAt());
    }
}
