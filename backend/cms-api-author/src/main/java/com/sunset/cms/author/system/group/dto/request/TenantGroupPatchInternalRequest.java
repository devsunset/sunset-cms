package com.sunset.cms.author.system.group.dto.request;

/**
 * TenantGroupPatchInternalRequest 레코드.
 *
 * 공통 코드 항목 부분 수정 파라미터다. touched 플래그가 true인 필드만 갱신하며,
 * 계정 테넌트와 자산 저장소 테넌트 양쪽에 같은 값으로 적용한다.
 */
public record TenantGroupPatchInternalRequest(
        long id,
        String name,
        boolean nameTouched,
        String description,
        boolean descriptionTouched,
        Boolean enabled,
        Integer sortOrder) {
}
