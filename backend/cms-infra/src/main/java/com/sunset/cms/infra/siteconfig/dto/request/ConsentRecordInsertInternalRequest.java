package com.sunset.cms.infra.siteconfig.dto.request;

/** 동의 기록 삽입용 내부 요청. 해시는 서비스에서 만들어 넘긴다. */
public record ConsentRecordInsertInternalRequest(
        String visitorKeyHash,
        String action,
        int policyVersion,
        String ipHash,
        String userAgent) {
}
