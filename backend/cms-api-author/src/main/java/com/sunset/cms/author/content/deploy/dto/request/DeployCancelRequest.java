package com.sunset.cms.author.content.deploy.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
/**
 * DeployCancelRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

@Schema(description = "발행 신청 취소(요청자) — 결재자 알림용 사유")
public record DeployCancelRequest(
        @Schema(description = "요청 취소 사유(필수)")
        String comment
) {
}
