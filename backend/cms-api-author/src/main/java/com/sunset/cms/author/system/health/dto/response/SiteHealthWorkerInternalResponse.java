package com.sunset.cms.author.system.health.dto.response;

import java.time.LocalDateTime;

/** worker 후처리 큐 점검 조회 행. 미처리 건수와 가장 오래된 대기, 마지막 처리 시각이다. */
public record SiteHealthWorkerInternalResponse(
        Long unprocessedCount,
        Long oldestWaitingSeconds,
        LocalDateTime lastProcessedAt) {
}
