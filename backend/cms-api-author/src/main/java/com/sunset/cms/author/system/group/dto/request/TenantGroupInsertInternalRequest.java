package com.sunset.cms.author.system.group.dto.request;

/**
 * TenantGroupInsertInternalRequest 레코드.
 *
 * 공통 코드 항목 삽입 파라미터다. 계정 테넌트({@code TENANT_GROUP})와
 * 자산 저장소 테넌트({@code ASSET_TENANT_GROUP}) 양쪽에 같은 값으로 쓴다.
 */
public record TenantGroupInsertInternalRequest(
        long codeGroupId,
        String code,
        String name,
        String description,
        boolean enabled,
        int sortOrder) {
}
