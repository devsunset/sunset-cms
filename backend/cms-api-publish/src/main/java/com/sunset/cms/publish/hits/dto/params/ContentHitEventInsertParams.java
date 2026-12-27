package com.sunset.cms.publish.hits.dto.params;

import java.time.Instant;
import lombok.Builder;

/**
 * ContentHitEventInsertParams 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Builder
public record ContentHitEventInsertParams(
        long contentId,
        Instant occurredAt,
        int hourOfDay,
        String referrerNormalized,
        String userAgent,
        String source,
        String streamMsgId) {}
