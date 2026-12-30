package com.sunset.cms.author.system.code.dto.response;

import java.time.OffsetDateTime;
/**
 * CommonCodeItemInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record CommonCodeItemInternalResponse(
        Long id,
        Long groupId,
        Long parentId,
        String code,
        String name,
        String description,
        String attr1,
        String attr2,
        String attr3,
        String attr4,
        String attr5,
        String attr6,
        String attr7,
        String codeDivision,
        Boolean systemOnly,
        Boolean enabled,
        Integer sortOrder,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        // 직접 자식 코드 개수 (목록/단건 조회 시 계산)
        Long childCount) {
}

