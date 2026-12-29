package com.sunset.cms.author.content.deploy.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.content.deploy.dto.row.DeployLatestRequestByContentRow;

/**
 * DeployLatestRequestByContentResponse 레코드.
 *
 * 매퍼 조회 행(DeployLatestRequestByContentRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record DeployLatestRequestByContentResponse(
        long contentId,
        long deployRequestId,
        String requestType,
        String status,
        OffsetDateTime requestedAt,
        Integer currentStageNo) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static DeployLatestRequestByContentResponse from(DeployLatestRequestByContentRow row) {
        return row == null ? null : new DeployLatestRequestByContentResponse(row.contentId(), row.deployRequestId(), row.requestType(), row.status(), row.requestedAt(), row.currentStageNo());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<DeployLatestRequestByContentResponse> fromList(List<DeployLatestRequestByContentRow> rows) {
        return rows == null ? List.of() : rows.stream().map(DeployLatestRequestByContentResponse::from).toList();
    }
}
