package com.sunset.cms.author.stat.content.usage.dto.response;

import java.time.LocalDate;

/**
 * AdminStatsDailyCountInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminStatsDailyCountResponse로 변환해 내보낸다.
 */
public record AdminStatsDailyCountInternalResponse(
        LocalDate statDate,
        Long count) {}
