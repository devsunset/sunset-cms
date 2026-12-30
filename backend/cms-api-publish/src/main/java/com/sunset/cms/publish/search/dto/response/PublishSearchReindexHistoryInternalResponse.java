package com.sunset.cms.publish.search.dto.response;

import java.time.OffsetDateTime;
/**
 * PublishSearchReindexHistoryInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PublishSearchReindexHistoryInternalResponse(
        Long id,
        Boolean recreateIndex,
        Boolean success,
        Long totalPublished,
        Long indexedCount,
        Long failedCount,
        Long elapsedMs,
        String requestedBy,
        String errorMessage,
        OffsetDateTime createdAt
) {
}
