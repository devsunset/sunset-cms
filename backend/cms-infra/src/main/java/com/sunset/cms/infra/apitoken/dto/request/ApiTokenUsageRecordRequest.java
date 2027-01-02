package com.sunset.cms.infra.apitoken.dto.request;

/** 토큰 사용 기록 입력. 인증 성공 시 누적·최근 사용과 일자별 건수를 올린다. */
public record ApiTokenUsageRecordRequest(Long tokenId, String clientIp) {
}
