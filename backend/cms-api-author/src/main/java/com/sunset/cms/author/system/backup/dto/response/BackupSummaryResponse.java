package com.sunset.cms.author.system.backup.dto.response;

import java.time.LocalDateTime;

/** 백업 화면 상단 요약: 현재 데이터 규모와 최근 실행 시각. */
public record BackupSummaryResponse(
        long contentCount,
        long trashedContentCount,
        long assetCount,
        LocalDateTime lastExportAt,
        LocalDateTime lastRestoreAt) {
}
