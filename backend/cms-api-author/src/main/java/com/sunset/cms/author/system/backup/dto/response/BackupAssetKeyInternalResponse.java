package com.sunset.cms.author.system.backup.dto.response;

/** 복원 계획용 기존 자산 키(id·fileKey 매칭). */
public record BackupAssetKeyInternalResponse(
        Long id,
        String fileKey) {
}
