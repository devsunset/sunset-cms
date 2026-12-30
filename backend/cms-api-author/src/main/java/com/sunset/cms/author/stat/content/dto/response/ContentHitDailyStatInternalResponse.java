package com.sunset.cms.author.stat.content.dto.response;

import java.time.LocalDate;

/**
 * ContentHitDailyStatInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 ContentHitDailyStatResponse로 변환해 내보낸다.
 */
public record ContentHitDailyStatInternalResponse(
        LocalDate statDate,
        Long viewCount,
        String dataSource) {}
