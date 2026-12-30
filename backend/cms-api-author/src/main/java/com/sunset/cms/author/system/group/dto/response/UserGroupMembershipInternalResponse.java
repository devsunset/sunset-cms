package com.sunset.cms.author.system.group.dto.response;

/**
 * UserGroupMembershipInternalResponse 레코드.
 *
 * 사용자 한 명의 그룹 멤버십 한 건이다. 구성원 추가·제거 뒤 기본 그룹을
 * 다시 정할 때(승격·레거시 {@code cms_user.group_id} 동기화) 사용한다.
 */
public record UserGroupMembershipInternalResponse(
        Long groupId,
        Boolean isDefault,
        Integer sortOrder) {
}
