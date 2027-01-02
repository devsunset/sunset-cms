package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDate;

/** 토큰 일자별 사용량 조회 행. */
public record ApiTokenUsageDayInternalResponse(LocalDate usageDate, Long requestCount) {
}
