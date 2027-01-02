package com.sunset.cms.author.system.apitoken.dto.response;

import java.time.LocalDate;

/** 토큰 일자별 사용량 응답. */
public record ApiTokenUsageDayResponse(LocalDate usageDate, Long requestCount) {
}
