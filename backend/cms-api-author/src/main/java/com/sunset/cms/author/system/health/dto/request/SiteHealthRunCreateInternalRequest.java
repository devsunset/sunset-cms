package com.sunset.cms.author.system.health.dto.request;

/** 상태 점검 실행 저장 입력. 항목 결과는 JSON 문자열로 저장한다. */
public record SiteHealthRunCreateInternalRequest(
        Long id,
        String overallStatus,
        String itemsJson,
        String checkedBy) {
}
