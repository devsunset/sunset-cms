package com.sunset.cms.author.content.content.dto.request;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Map;
/**
 * ContentUpdateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ContentUpdateRequest(
        @Size(max = 255, message = "제목은 255자 이내여야 합니다.")
        String title,

        @Size(max = 1024, message = "슬러그는 1024자 이내여야 합니다.")
        String slug,

        Map<String, Object> metadata,

        Long siteNodeId,

        /** 선택한 콘텐츠 유형(미전송 시 기존 마스터·활성 리비전·metadata 순으로 유지). */
        @JsonProperty("contentTypeId")
        @JsonAlias("content_type_id")
        Long contentTypeId,

        @Pattern(
                regexp = "DRAFT|EDITING_IN_PROGRESS|PENDING_APPROVAL|REJECTED|SCHEDULED|CANCELLED|PUBLISHED|ARCHIVED",
                message = "status는 DRAFT, EDITING_IN_PROGRESS, PENDING_APPROVAL, REJECTED, SCHEDULED, CANCELLED, PUBLISHED, ARCHIVED 중 하나여야 합니다."
        )
        String status,

        /** status=SCHEDULED일 때 필수인 예약 발행 시각(미래 시각). */
        LocalDateTime scheduledPublishAt,

        /** 발행 만료 시각(미래 시각). null이면 기존 값 유지, 해제는 clearExpiresAt=true. */
        LocalDateTime expiresAt,

        /** true이면 만료 시각을 해제한다(expiresAt보다 우선). */
        Boolean clearExpiresAt
) {}
