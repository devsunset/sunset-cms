package com.sunset.cms.author.system.group.dto.response;

import java.time.OffsetDateTime;

/**
 * TenantGroupInternalResponse 레코드.
 *
 * 그룹(테넌트) 관리 목록/단건 응답이다. 실체는 공통 코드 {@code TENANT_GROUP}의
 * 루트 항목이며, 소속 사용자 수·자산 수(자산 저장소 그룹 {@code ASSET_TENANT_GROUP}
 * 동일 코드 기준, 휴지통 포함)를 함께 내려 화면에서 삭제 가능 여부를 판단하게 한다.
 */
public record TenantGroupInternalResponse(
        Long id,
        String code,
        String name,
        String description,
        Boolean enabled,
        Integer sortOrder,
        Long memberCount,
        Long defaultMemberCount,
        Long assetCount,
        Long childCount,
        Long permissionCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
