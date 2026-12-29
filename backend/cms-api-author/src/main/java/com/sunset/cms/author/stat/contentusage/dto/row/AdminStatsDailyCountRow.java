package com.sunset.cms.author.stat.contentusage.dto.row;

import java.time.LocalDate;

/**
 * AdminStatsDailyCountRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminStatsDailyCountResponse로 변환해 내보낸다.
 */
public record AdminStatsDailyCountRow(
        LocalDate statDate,
        Long count) {}
