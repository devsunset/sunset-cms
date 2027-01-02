package com.sunset.cms.author.system.backup.dto.response;

/** 복원 계획용 기존 콘텐츠 키(슬러그 충돌 판정). */
public record BackupContentKeyInternalResponse(
        Long id,
        String slug,
        Long siteNodeId,
        Boolean deleted) {
}
