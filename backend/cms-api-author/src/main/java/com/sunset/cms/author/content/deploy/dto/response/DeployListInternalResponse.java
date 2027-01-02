package com.sunset.cms.author.content.deploy.dto.response;

import java.time.OffsetDateTime;
/**
 * DeployListInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record DeployListInternalResponse(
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
        // 요청 항목 중 {@code cms_deploy_request_item.id} 최소(먼저 등록) 콘텐츠의 제목.
        String firstContentTitle,
        // 현재 결재 단계의 첫 승인자 표시명({@code cms_user.username}, {@code sort_order}·id 순).
        String firstApproverUsername,
        // 현재 결재 단계에 배정된 승인자 수.
        long currentStageApproverCount,
        // 현재 결재 단계 시작 시각(이전 단계 최종 결정 시각, 1단계는 요청 시각). SLA 기한 계산용.
        OffsetDateTime currentStageStartedAt
) {
}
