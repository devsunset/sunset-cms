package com.sunset.cms.common.dto.response;

import java.time.LocalDateTime;
import java.util.Map;
/**
 * ContentRevisionInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ContentRevisionInternalResponse(
        Long id,
        Long contentId,
        String title,
        String slug,
        Map<String, Object> metadata,
        Long contentTypeId,
        String workflowStatus,
        Integer version,
        LocalDateTime scheduledPublishAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime expiresAt
) {}
