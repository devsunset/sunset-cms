package com.sunset.cms.author.system.backup.dto.response;

import java.util.List;

/**
 * 복원 미리보기. valid가 false면 errors를 고치기 전에는 복원할 수 없고,
 * conflicts 항목은 복원 시 건너뛰고 나머지만 적용된다.
 */
public record BackupPreviewResponse(
        String fileName,
        String exportedAt,
        String exportedBy,
        int formatVersion,
        boolean checksumValid,
        int contentCount,
        int revisionCount,
        int assetCount,
        boolean valid,
        BackupPlanResponse plan,
        List<BackupIssueResponse> conflicts,
        List<String> warnings,
        List<String> errors) {
}
