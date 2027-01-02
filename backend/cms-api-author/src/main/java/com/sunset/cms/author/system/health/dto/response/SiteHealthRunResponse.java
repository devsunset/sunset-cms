package com.sunset.cms.author.system.health.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/** 상태 점검 실행 결과. 최근 점검과 이력 목록에 같은 형태를 쓴다. */
public record SiteHealthRunResponse(
        Long id,
        String overallStatus,
        String checkedBy,
        LocalDateTime checkedAt,
        List<SiteHealthItemResponse> items) {
}
