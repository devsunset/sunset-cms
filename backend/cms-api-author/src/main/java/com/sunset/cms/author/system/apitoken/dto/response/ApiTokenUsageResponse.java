package com.sunset.cms.author.system.apitoken.dto.response;

import java.util.List;

/** 토큰 사용량 응답. 누적·최근 사용과 최근 일자별 건수를 함께 준다. */
public record ApiTokenUsageResponse(
        Long tokenId,
        Long totalUsageCount,
        List<ApiTokenUsageDayResponse> days) {
}
