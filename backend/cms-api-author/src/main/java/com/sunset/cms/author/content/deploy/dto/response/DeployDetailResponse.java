package com.sunset.cms.author.content.deploy.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
/**
 * DeployDetailResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record DeployDetailResponse(
        long id,
        String requestType,
        String priority,
        String status,
        String requestedBy,
        String requestedByUsername,
        OffsetDateTime requestedAt,
        OffsetDateTime scheduleAt,
        String message,
        int currentStageNo,
        Long approvalLineId,
        List<DeployDetailItemResponse> items,
        List<DeployDetailStageResponse> stages,
        boolean canApprove,
        boolean canReject,
        boolean canCancelRequest
) {
}
