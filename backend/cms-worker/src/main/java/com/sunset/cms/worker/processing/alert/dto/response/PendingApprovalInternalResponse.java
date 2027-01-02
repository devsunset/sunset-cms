package com.sunset.cms.worker.processing.alert.dto.response;

import java.time.OffsetDateTime;

/** 결재 대기 신청 조회 행(SLA 알림 대상). stageStartedAt은 현재 단계가 시작된 시각이다. */
public record PendingApprovalInternalResponse(
        long requestId,
        String priority,
        String status,
        String requestedBy,
        String requestedByUsername,
        int currentStageNo,
        OffsetDateTime stageStartedAt,
        String firstContentTitle,
        long itemCount) {
}
