package com.sunset.cms.author.system.group.dto.response;

/**
 * TenantGroupCandidateInternalResponse 레코드.
 *
 * 그룹에 아직 소속되지 않은 사용자(추가 후보) 행이다. 현재 소속 그룹 수와
 * 기본 그룹명을 함께 내려 추가 시 기본 그룹 변경 영향을 판단하게 한다.
 */
public record TenantGroupCandidateInternalResponse(
        String userId,
        String username,
        String email,
        String roleId,
        String accountStatus,
        Long groupCount,
        String defaultGroupName) {
}
