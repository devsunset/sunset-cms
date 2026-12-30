package com.sunset.cms.author.content.taxonomy.dto.response;
/**
 * TaxonomySearchInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record TaxonomySearchInternalResponse(
        long id,
        long groupId,
        Long parentId,
        String code,
        String name,
        Integer sortOrder,
        String description,
        boolean enabled,
        long childCount,
        String pathText,
        String pathIdsCsv
) {
}

