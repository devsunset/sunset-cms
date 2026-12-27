package com.sunset.cms.author.content.approvalline.dto.response;

import java.util.List;
/**
 * ApprovalLineMeResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ApprovalLineMeResponse(
        Long approvalLineId,
        String scopeType,
        List<ApprovalLineStageResponse> stages
) {
    public static ApprovalLineMeResponse empty() {
        return new ApprovalLineMeResponse(null, "USER_DEFAULT", List.of());
    }
}

