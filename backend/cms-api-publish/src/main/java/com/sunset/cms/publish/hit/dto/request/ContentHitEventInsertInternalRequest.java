package com.sunset.cms.publish.hit.dto.request;

import java.time.Instant;
import lombok.Builder;

/**
 * ContentHitEventInsertInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Builder
public record ContentHitEventInsertInternalRequest(
        long contentId,
        Instant occurredAt,
        int hourOfDay,
        String referrerNormalized,
        String userAgent,
        String source,
        String streamMsgId) {}
