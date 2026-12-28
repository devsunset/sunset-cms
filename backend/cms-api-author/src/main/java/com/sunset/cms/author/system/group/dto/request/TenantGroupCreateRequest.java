package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * TenantGroupCreateRequest 레코드.
 *
 * 그룹(테넌트) 등록 요청이다. {@code code}는 대문자 영문·언더스코어만 허용되며
 * 자산 저장 경로에도 쓰이므로 등록 후 변경할 수 없다.
 * {@code sortOrder}를 비우면 목록 맨 뒤에 배치된다.
 */
public record TenantGroupCreateRequest(
        @NotBlank @Size(max = 49) String code,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 500) String description,
        Boolean enabled,
        Integer sortOrder) {
}
