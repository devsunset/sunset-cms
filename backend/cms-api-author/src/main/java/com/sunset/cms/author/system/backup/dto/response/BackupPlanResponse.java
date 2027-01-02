package com.sunset.cms.author.system.backup.dto.response;

/** 복원 계획·결과 건수. 미리보기와 실제 복원이 같은 집계를 쓴다. */
public record BackupPlanResponse(
        int contentCreate,
        int contentUpdate,
        int contentSkip,
        int contentConflict,
        int revisionUpsert,
        int assetCreate,
        int assetUpdate,
        int assetSkip,
        int assetConflict) {
}
