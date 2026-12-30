package com.sunset.cms.author.system.group.dto.response;

import java.time.OffsetDateTime;

/**
 * TenantGroupMemberInternalResponse 레코드.
 *
 * 그룹 소속 사용자 목록 응답이다. {@code cms_user_group} 멤버십과 레거시
 * {@code cms_user.group_id} 소속을 합쳐 중복 없이 내려준다.
 * 레거시 소속만 있는 사용자는 {@code joinedAt}이 null이다.
 */
public record TenantGroupMemberInternalResponse(
        String userId,
        String username,
        String email,
        String roleId,
        String accountStatus,
        Boolean isDefault,
        OffsetDateTime joinedAt) {
}
