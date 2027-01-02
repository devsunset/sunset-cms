package com.sunset.cms.author.system.backup.dto.response;

/** 미리보기·복원 결과의 충돌·경고 한 건. type은 CONTENT 또는 ASSET. */
public record BackupIssueResponse(
        String type,
        Long id,
        String title,
        String reason) {
}
