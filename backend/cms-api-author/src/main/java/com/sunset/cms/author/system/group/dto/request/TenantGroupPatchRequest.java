package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.constraints.Size;

/**
 * TenantGroupPatchRequest 레코드.
 *
 * 그룹(테넌트) 수정 요청이다. null 필드는 기존 값을 유지하고,
 * {@code description}을 빈 문자열로 보내면 설명을 지운다.
 * {@code code}는 자산 저장 경로와 연결돼 있어 변경할 수 없으며,
 * 기존 코드와 다른 값을 보내면 거부된다.
 */
public record TenantGroupPatchRequest(
        @Size(max = 49) String code,
        @Size(max = 100) String name,
        @Size(max = 500) String description,
        Boolean enabled,
        Integer sortOrder) {
}
