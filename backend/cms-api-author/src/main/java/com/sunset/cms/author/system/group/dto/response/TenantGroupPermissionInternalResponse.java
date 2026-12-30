package com.sunset.cms.author.system.group.dto.response;

/**
 * TenantGroupPermissionInternalResponse 레코드.
 *
 * 그룹에 부여된 추가 권한 한 건(리소스·액션)이다. 소속 사용자는 본인
 * 역할 권한에 더해 이 권한을 갖는다(그룹이 사용 중일 때만).
 */
public record TenantGroupPermissionInternalResponse(
        String resourceCode,
        String action) {
}
