package com.sunset.cms.author.content.deploy.dto.response;

import com.sunset.cms.common.alert.ApprovalSlaPolicy;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * DeployListResponse 레코드.
 *
 * 매퍼 조회 행(DeployListInternalResponse)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record DeployListResponse(
        long id,
        String requestType,
        String priority,
        String status,
        String requestedBy,
        String requestedByUserid,
        String requestedByUsername,
        OffsetDateTime requestedAt,
        OffsetDateTime scheduleAt,
        long itemCount,
        Integer currentStageNo,
        String firstContentTitle,
        String firstApproverUsername,
        long currentStageApproverCount,
        // 결재 기한(SLA) 시각. 결재 대기 상태가 아니면 null.
        OffsetDateTime approvalDueAt,
        // NONE(대기 아님), OK, DUE_SOON(임박), OVERDUE(초과)
        String slaStatus) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static DeployListResponse from(DeployListInternalResponse row) {
        return from(row, null, ApprovalSlaPolicy.STATUS_NONE);
    }

    /** SLA 기한·상태를 포함해 변환한다. */
    public static DeployListResponse from(
            DeployListInternalResponse row, OffsetDateTime approvalDueAt, String slaStatus) {
        return row == null ? null : new DeployListResponse(
                row.id(), row.requestType(), row.priority(), row.status(), row.requestedBy(),
                row.requestedByUserid(), row.requestedByUsername(), row.requestedAt(), row.scheduleAt(),
                row.itemCount(), row.currentStageNo(), row.firstContentTitle(), row.firstApproverUsername(),
                row.currentStageApproverCount(), approvalDueAt,
                slaStatus == null ? ApprovalSlaPolicy.STATUS_NONE : slaStatus);
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<DeployListResponse> fromList(List<DeployListInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(DeployListResponse::from).toList();
    }
}
