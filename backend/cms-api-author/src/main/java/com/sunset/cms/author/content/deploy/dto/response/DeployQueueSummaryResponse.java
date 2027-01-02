package com.sunset.cms.author.content.deploy.dto.response;

import java.util.Map;

/**
 * DeployQueueSummaryResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record DeployQueueSummaryResponse(
        long total,
        Map<String, Long> countByStatus,
        // 결재 기한 초과 건수(검색 조건 기준). 집계하지 않은 경로(대시보드)는 null.
        Long slaOverdueCount,
        // 결재 기한 임박 건수(검색 조건 기준). 집계하지 않은 경로는 null.
        Long slaDueSoonCount) {

    public DeployQueueSummaryResponse(long total, Map<String, Long> countByStatus) {
        this(total, countByStatus, null, null);
    }
}
