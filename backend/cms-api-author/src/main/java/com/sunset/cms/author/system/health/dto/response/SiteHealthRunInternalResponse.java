package com.sunset.cms.author.system.health.dto.response;

import java.time.LocalDateTime;

/** 상태 점검 실행 조회 행. items는 JSON 문자열로 읽어 서비스에서 변환한다. */
public record SiteHealthRunInternalResponse(
        Long id,
        String overallStatus,
        String itemsJson,
        String checkedBy,
        LocalDateTime createdAt) {
}
