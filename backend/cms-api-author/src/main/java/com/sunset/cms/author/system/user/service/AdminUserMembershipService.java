package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** 관리자 사용자의 그룹 소속 적용과 그룹 선택 검증을 담당한다. */
@Service
@RequiredArgsConstructor
public class AdminUserMembershipService {

    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final RbacPermissionService rbacPermissionService;

    public void applyMemberships(String userId, List<Long> rawGroupIds, Long rawDefaultGroupId) {
        if (userId == null || userId.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 사용자입니다.");
        }
        List<Long> groupIds = normalizeGroupIds(rawGroupIds);
        Long defaultGroupId = resolveDefaultGroupId(groupIds, rawDefaultGroupId);
        // 비활성 그룹 매핑 방지(권한 누수/조회 누락 방지)
        validateEnabledGroups(groupIds);

        // 단순성을 위해 전량 삭제 후 재삽입(그룹 수가 작고 트랜잭션 내 처리)
        cmsUserAdminMapper.deleteUserGroups(userId);
        for (Long groupId : groupIds) {
            boolean isDefault = defaultGroupId != null && defaultGroupId.equals(groupId);
            cmsUserAdminMapper.insertUserGroup(userId, groupId, isDefault);
        }
        cmsUserAdminMapper.updateUserGroupId(userId, defaultGroupId);
        // 소속이 바뀌면 그룹 추가 권한 판정도 즉시 바뀌어야 한다.
        rbacPermissionService.evictGroupPermissionCacheForUser(userId);
    }

    private static List<Long> normalizeGroupIds(List<Long> rawGroupIds) {
        if (rawGroupIds == null || rawGroupIds.isEmpty()) {
            return List.of();
        }
        Set<Long> unique = new LinkedHashSet<>();
        for (Long groupId : rawGroupIds) {
            if (groupId == null || groupId <= 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupId가 포함되어 있습니다.");
            }
            unique.add(groupId);
        }
        return List.copyOf(unique);
    }

    private static Long resolveDefaultGroupId(List<Long> groupIds, Long rawDefaultGroupId) {
        if (groupIds.isEmpty()) {
            if (rawDefaultGroupId != null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "groupIds가 없으면 defaultGroupId를 지정할 수 없습니다.");
            }
            return null;
        }
        if (rawDefaultGroupId == null) {
            return groupIds.get(0);
        }
        if (!groupIds.contains(rawDefaultGroupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "defaultGroupId는 groupIds에 포함되어야 합니다.");
        }
        return rawDefaultGroupId;
    }

    private void validateEnabledGroups(List<Long> groupIds) {
        if (groupIds.isEmpty()) {
            return;
        }
        long enabledCount = cmsUserAdminMapper.countEnabledGroupsByIds(groupIds);
        if (enabledCount != groupIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성화된 그룹만 매핑할 수 있습니다.");
        }
    }

    /**
     * 비로그인 계정 신청 등에서 사용자 행이 없을 때 테넌트 그룹 선택만 검증한다.
     * ({@link #applyMemberships}와 동일 규칙)
     */
    public void validateTenantGroupSelection(List<Long> rawGroupIds, Long rawDefaultGroupId) {
        List<Long> groupIds = normalizeGroupIds(rawGroupIds == null ? List.of() : rawGroupIds);
        resolveDefaultGroupId(groupIds, rawDefaultGroupId);
        validateEnabledGroups(groupIds);
    }

}
