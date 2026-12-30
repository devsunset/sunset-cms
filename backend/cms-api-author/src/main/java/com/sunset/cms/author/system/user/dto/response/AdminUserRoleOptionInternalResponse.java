package com.sunset.cms.author.system.user.dto.response;



/**
 * AdminUserRoleOptionInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminUserRoleOptionResponse로 변환해 내보낸다.
 */
public record AdminUserRoleOptionInternalResponse(
        String id,
        String name,
        String label) {}
