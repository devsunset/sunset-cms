package com.sunset.cms.author.content.deploy.dto.request;

import java.time.OffsetDateTime;

/**
 * DeployQueueBaseFilterInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record DeployQueueBaseFilterInternalRequest(
        String requestType,
        String priority,
        OffsetDateTime requestedFrom,
        OffsetDateTime requestedTo,
        String requesterQuery,
        String contentTitleQuery,
        String approverNameQuery,
        Integer stageNo,
        String requestedByUserId,
        String currentApproverUserId) {
}
