package com.sunset.cms.author.site.quality.dto.response;

import java.time.OffsetDateTime;

/**
 * QualityCheckRunInternalResponse 레코드.
 *
 * 점검 실행 이력 조회 행(cms_quality_check_run).
 */
public record QualityCheckRunInternalResponse(
        Long id,
        String checkType,
        String status,
        Integer contentCount,
        Integer targetCount,
        Integer issueCount,
        Integer errorCount,
        Integer warningCount,
        Integer skippedCount,
        Boolean includeExternal,
        OffsetDateTime startedAt,
        OffsetDateTime finishedAt,
        String createdBy) {}
