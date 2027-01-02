package com.sunset.cms.author.system.backup.dto.response;

import java.util.List;

/** 복원 실행 결과. conflicts는 건너뛴 항목이며 나머지는 한 트랜잭션으로 적용됐다. */
public record BackupRestoreResponse(
        String fileName,
        BackupPlanResponse applied,
        List<BackupIssueResponse> conflicts,
        List<String> warnings) {
}
