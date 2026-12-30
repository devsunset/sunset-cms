package com.sunset.cms.author.system.code.dto.request;
/**
 * CommonCodeItemPatchInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record CommonCodeItemPatchInternalRequest(
        long id,
        Long groupId,
        boolean groupIdTouched,
        Long parentId,
        boolean parentIdTouched,
        String code,
        boolean codeTouched,
        String name,
        boolean nameTouched,
        String description,
        boolean descriptionTouched,
        String attr1,
        boolean attr1Touched,
        String attr2,
        boolean attr2Touched,
        String attr3,
        boolean attr3Touched,
        String attr4,
        boolean attr4Touched,
        String attr5,
        boolean attr5Touched,
        String attr6,
        boolean attr6Touched,
        String attr7,
        boolean attr7Touched,
        Boolean systemOnly,
        Boolean enabled,
        Integer sortOrder
) {
}

