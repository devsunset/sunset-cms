package com.sunset.cms.author.content.deploy.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.content.deploy.dto.row.DeployListRow;

/**
 * DeployListResponse 레코드.
 *
 * 매퍼 조회 행(DeployListRow)을 API 응답으로 변환한 형태이다.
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
        long currentStageApproverCount) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static DeployListResponse from(DeployListRow row) {
        return row == null ? null : new DeployListResponse(row.id(), row.requestType(), row.priority(), row.status(), row.requestedBy(), row.requestedByUserid(), row.requestedByUsername(), row.requestedAt(), row.scheduleAt(), row.itemCount(), row.currentStageNo(), row.firstContentTitle(), row.firstApproverUsername(), row.currentStageApproverCount());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<DeployListResponse> fromList(List<DeployListRow> rows) {
        return rows == null ? List.of() : rows.stream().map(DeployListResponse::from).toList();
    }
}
