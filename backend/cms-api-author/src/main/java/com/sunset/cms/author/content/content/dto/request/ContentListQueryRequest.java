package com.sunset.cms.author.content.content.dto.request;

import java.time.LocalDateTime;

/**
 * ContentListQueryRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ContentListQueryRequest(
        int page,
        int size,
        Long id,
        Long siteNodeId,
        boolean includeDescendants,
        Long taxonomyId,
        String mappingFilter,
        String q,
        String title,
        String slug,
        String author,
        String status,
        String serviceStatus,
        LocalDateTime serviceStatusAtFrom,
        LocalDateTime serviceStatusAtTo,
        String workflowStatus,
        LocalDateTime workflowStatusAtFrom,
        LocalDateTime workflowStatusAtTo,
        String serviceStatusActor,
        String workflowStatusActor,
        String sortBy,
        String sortDir
) {
}
