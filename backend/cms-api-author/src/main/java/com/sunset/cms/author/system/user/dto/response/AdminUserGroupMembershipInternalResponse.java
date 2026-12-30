package com.sunset.cms.author.system.user.dto.response;



/**
 * AdminUserGroupMembershipInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminUserGroupMembershipResponse로 변환해 내보낸다.
 */
public record AdminUserGroupMembershipInternalResponse(
        Long groupId,
        String groupCode,
        String groupName,
        Boolean isDefault) {}
