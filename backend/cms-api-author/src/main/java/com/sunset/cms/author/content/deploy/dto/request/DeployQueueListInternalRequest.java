package com.sunset.cms.author.content.deploy.dto.request;

import java.time.OffsetDateTime;

/**
 * DeployQueueListInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record DeployQueueListInternalRequest(
        int page,
        int size,
        String status,
        String requestType,
        String priority,
        OffsetDateTime requestedFrom,
        OffsetDateTime requestedTo,
        String requesterQuery,
        String contentTitleQuery,
        String approverNameQuery,
        Integer stageNo,
        // 서버에서만 세팅(본인 기준 스코프).
        String requestedByUserId,
        // 서버에서만 세팅(본인 기준 스코프: 현재 결재 단계 승인자).
        String currentApproverUserId,
        String sortBy,
        String sortDir) {
}
