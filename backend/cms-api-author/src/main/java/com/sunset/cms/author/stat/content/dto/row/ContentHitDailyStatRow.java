package com.sunset.cms.author.stat.content.dto.row;

import java.time.LocalDate;

/**
 * ContentHitDailyStatRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 ContentHitDailyStatResponse로 변환해 내보낸다.
 */
public record ContentHitDailyStatRow(
        LocalDate statDate,
        Long viewCount,
        String dataSource) {}
