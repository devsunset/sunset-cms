package com.sunset.cms.author.system.group.dto.response;

/**
 * TenantGroupMemberChangeResponse 레코드.
 *
 * 구성원 추가·제거·기본 그룹 지정 결과다. {@code memberCount}는 변경 후
 * 그룹 소속 사용자 수이며, 이미 소속이라 건너뛴 사용자는
 * {@code alreadyMemberCount}로 구분해 화면이 결과를 정확히 안내하게 한다.
 */
public record TenantGroupMemberChangeResponse(
        long groupId,
        int addedCount,
        int alreadyMemberCount,
        int removedCount,
        long memberCount) {
}
