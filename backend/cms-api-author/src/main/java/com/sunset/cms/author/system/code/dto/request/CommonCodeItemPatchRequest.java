package com.sunset.cms.author.system.code.dto.request;
/**
 * CommonCodeItemPatchRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record CommonCodeItemPatchRequest(
        Long groupId,
        Long parentId,
        /** true면 parentId를 NULL로 초기화(루트로 이동) */
        Boolean clearParent,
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
        Integer sortOrder,
        Boolean enabled,
        Boolean systemOnly) {
}

