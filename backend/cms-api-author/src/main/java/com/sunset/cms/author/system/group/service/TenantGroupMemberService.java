package com.sunset.cms.author.system.group.service;

import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionCatalogResponse;

import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionResponse;

import com.sunset.cms.author.system.group.dto.response.TenantGroupCandidateResponse;

import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberResponse;

import com.sunset.cms.author.system.group.dto.response.TenantGroupResponse;

import com.sunset.cms.author.system.group.dto.request.TenantGroupInsertInternalRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchInternalRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupCreateRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupMemberAddRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPermissionsRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupReorderRequest;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberChangeResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionsResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupCandidateInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionCatalogInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupInternalResponse;
import com.sunset.cms.author.system.group.dto.response.UserGroupMembershipInternalResponse;
import com.sunset.cms.author.system.group.mapper.TenantGroupMapper;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * TenantGroupMemberService 클래스.
 *
 * 그룹(테넌트) 관리 유스케이스를 처리한다. 실체는 공통 코드 {@code TENANT_GROUP}
 * 루트 항목이며, 자산 저장소 그룹 {@code ASSET_TENANT_GROUP}의 동일 코드 항목을
 * 항상 함께 만들고·고치고·지워 두 테넌트 축이 어긋나지 않게 한다.
 * 소속 사용자·자산·하위 코드·승인 대기 계정 신청이 남아 있으면 삭제를 거부하고,
 * 대신 비활성화로 신규 소속·업로드를 막도록 안내한다.
 *
 * <p>구성원은 {@code cms_user_group} 멤버십이 본체이고 {@code cms_user.group_id}는
 * 기본 그룹의 레거시 동기화 값이다(사용자 관리의 그룹 지정과 동일 규칙).
 * 그룹 추가 권한({@code cms_group_permission})은 역할 권한에 더해지며,
 * 권한이 설정된 그룹의 구성원 변경·재활성화는 권한 관리자
 * (RBAC_ADMIN UPDATE)만 할 수 있다. 그룹 관리 권한만으로 소속을 바꿔
 * 자기 권한을 올리는 상승 경로를 막기 위해서다.</p>
 */
@Service
@RequiredArgsConstructor
public class TenantGroupMemberService {

    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 500;
    private static final int MAX_MEMBER_ADD_BATCH = 100;
    private static final int MAX_GROUP_PERMISSIONS = 300;
    private static final Set<String> PERMISSION_ACTIONS =
            Set.of("READ", "CREATE", "UPDATE", "DELETE", "EXPORT_EXCEL", "PUBLISH", "APPROVE");
    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private final TenantGroupMapper mapper;
    private final RbacPermissionService rbacPermissionService;

    @Transactional(readOnly = true)
    public SearchResultResponse<TenantGroupMemberResponse> members(long id, String searchText, int page, int size) {
        findOrThrow(id);
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = escapeLike(CommonUtil.blankToNull(searchText));
        long total = mapper.countMembers(id, st);
        List<TenantGroupMemberInternalResponse> items = mapper.selectMembersPaged(id, st, safePage * safeSize, safeSize);
        return SearchResultResponse.of(total, safePage, safeSize, TenantGroupMemberResponse.fromList(items));
    }


    @Transactional(readOnly = true)
    public SearchResultResponse<TenantGroupCandidateResponse> candidates(
            long id, String searchText, int page, int size) {
        findOrThrow(id);
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = escapeLike(CommonUtil.blankToNull(searchText));
        long total = mapper.countCandidates(id, st);
        List<TenantGroupCandidateInternalResponse> items =
                mapper.selectCandidatesPaged(id, st, safePage * safeSize, safeSize);
        return SearchResultResponse.of(total, safePage, safeSize, TenantGroupCandidateResponse.fromList(items));
    }

    /**
     * 구성원 일괄 추가. 사용 중인 그룹에만 추가할 수 있고(사용자 관리의
     * 그룹 지정과 동일 규칙), 이미 소속인 사용자는 건너뛰어 개수로 알린다.
     * 기본 그룹이 없는 사용자는 이 그룹이 기본 그룹이 되며,
     * {@code makeDefault}면 기존 기본 그룹을 이 그룹으로 바꾼다.
     */
    @Transactional
    public TenantGroupMemberChangeResponse addMembers(
            long id, TenantGroupMemberAddRequest req, UserPrincipal actor) {
        TenantGroupInternalResponse group = findOrThrow(id);
        requirePermissionAdminIfPrivileged(id, actor);
        if (!Boolean.TRUE.equals(group.enabled())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "미사용 그룹에는 구성원을 추가할 수 없습니다. 먼저 그룹을 사용으로 바꾸세요.");
        }
        List<String> userIds = normalizeUserIds(req.userIds());
        requireExistingUsers(userIds);
        boolean makeDefault = Boolean.TRUE.equals(req.makeDefault());
        int added = 0;
        int already = 0;
        for (String userId : userIds) {
            List<UserGroupMembershipInternalResponse> memberships = mapper.selectUserMemberships(userId);
            Long legacyGroupId = mapper.selectUserLegacyGroupId(userId);
            boolean member = memberships.stream().anyMatch(m -> m.groupId() == id)
                    || (legacyGroupId != null && legacyGroupId == id);
            if (member) {
                already++;
                // 레거시 소속만 있으면 멤버십 행으로 실체화해 이후 규칙을 일원화한다.
                mapper.insertMembership(userId, id, false);
                if (makeDefault) {
                    normalizeDefaultGroup(userId, id);
                }
                continue;
            }
            mapper.insertMembership(userId, id, false);
            added++;
            boolean hasAnyGroup = !memberships.isEmpty() || legacyGroupId != null;
            if (makeDefault || !hasAnyGroup) {
                normalizeDefaultGroup(userId, id);
            } else {
                normalizeDefaultGroup(userId, null);
            }
        }
        rbacPermissionService.evictGroupPermissionCache();
        return new TenantGroupMemberChangeResponse(
                id, added, already, 0, findOrThrow(id).memberCount());
    }

    /**
     * 구성원 제거. 미사용 그룹에서도 제거할 수 있다(정리 목적).
     * 기본 그룹이었다면 남은 소속 중 그룹 정렬 순서가 가장 앞인 그룹이
     * 기본 그룹으로 승격되고, 남은 소속이 없으면 기본 그룹이 비워진다.
     */
    @Transactional
    public TenantGroupMemberChangeResponse removeMember(
            long id, String userId, UserPrincipal actor) {
        findOrThrow(id);
        requirePermissionAdminIfPrivileged(id, actor);
        String target = normalizeUserId(userId);
        requireExistingUsers(List.of(target));
        List<UserGroupMembershipInternalResponse> memberships = mapper.selectUserMemberships(target);
        Long legacyGroupId = mapper.selectUserLegacyGroupId(target);
        boolean member = memberships.stream().anyMatch(m -> m.groupId() == id)
                || (legacyGroupId != null && legacyGroupId == id);
        if (!member) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "이 그룹의 소속 사용자가 아닙니다: " + target);
        }
        mapper.deleteMembership(target, id);
        if (legacyGroupId != null && legacyGroupId == id) {
            mapper.updateUserLegacyGroupId(target, null);
        }
        normalizeDefaultGroup(target, null);
        rbacPermissionService.evictGroupPermissionCache();
        return new TenantGroupMemberChangeResponse(
                id, 0, 0, 1, findOrThrow(id).memberCount());
    }

    /** 구성원의 기본 그룹을 이 그룹으로 지정한다(사용 중인 그룹만). */
    @Transactional
    public TenantGroupMemberChangeResponse setDefaultMember(
            long id, String userId, UserPrincipal actor) {
        TenantGroupInternalResponse group = findOrThrow(id);
        requirePermissionAdminIfPrivileged(id, actor);
        if (!Boolean.TRUE.equals(group.enabled())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "미사용 그룹은 기본 그룹으로 지정할 수 없습니다. 먼저 그룹을 사용으로 바꾸세요.");
        }
        String target = normalizeUserId(userId);
        requireExistingUsers(List.of(target));
        List<UserGroupMembershipInternalResponse> memberships = mapper.selectUserMemberships(target);
        Long legacyGroupId = mapper.selectUserLegacyGroupId(target);
        boolean member = memberships.stream().anyMatch(m -> m.groupId() == id)
                || (legacyGroupId != null && legacyGroupId == id);
        if (!member) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "이 그룹의 소속 사용자가 아닙니다: " + target);
        }
        mapper.insertMembership(target, id, false);
        normalizeDefaultGroup(target, id);
        rbacPermissionService.evictGroupPermissionCache();
        return new TenantGroupMemberChangeResponse(
                id, 0, 0, 0, findOrThrow(id).memberCount());
    }

    @Transactional(readOnly = true)
    public TenantGroupPermissionsResponse permissions(long id) {
        TenantGroupInternalResponse group = findOrThrow(id);
        return new TenantGroupPermissionsResponse(
                id,
                group.code(),
                Boolean.TRUE.equals(group.enabled()),
                TenantGroupPermissionResponse.fromList(mapper.selectGroupPermissions(id)),
                TenantGroupPermissionCatalogResponse.fromList(mapper.selectPermissionCatalog()));
    }

    /**
     * 그룹 추가 권한 전체 교체. 카탈로그(메뉴 ∪ 역할 권한 리소스)에 없는
     * 리소스, 허용되지 않은 액션, 엑셀 미지원 리소스의 EXPORT_EXCEL,
     * 중복 조합은 거부한다. READ 없이 다른 액션만 있는 리소스는
     * READ를 함께 부여한다.
     */
    @Transactional
    public TenantGroupPermissionsResponse replacePermissions(
            long id, TenantGroupPermissionsRequest req) {
        TenantGroupInternalResponse group = findOrThrow(id);
        if (req.permissions() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "permissions는 필수입니다.");
        }
        if (req.permissions().size() > MAX_GROUP_PERMISSIONS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "그룹 권한은 최대 " + MAX_GROUP_PERMISSIONS + "건까지 설정할 수 있습니다.");
        }
        Map<String, TenantGroupPermissionCatalogInternalResponse> catalog = new LinkedHashMap<>();
        for (TenantGroupPermissionCatalogInternalResponse row : mapper.selectPermissionCatalog()) {
            catalog.put(row.resourceCode(), row);
        }
        Set<String> keys = new LinkedHashSet<>();
        for (TenantGroupPermissionsRequest.PermissionItem item : req.permissions()) {
            if (item == null || item.resourceCode() == null || item.action() == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "권한 항목이 비어 있습니다.");
            }
            String resource = item.resourceCode().trim().toUpperCase(Locale.ROOT);
            String action = item.action().trim().toUpperCase(Locale.ROOT);
            TenantGroupPermissionCatalogInternalResponse catalogRow = catalog.get(resource);
            if (catalogRow == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "부여할 수 없는 리소스입니다: " + resource);
            }
            if (!PERMISSION_ACTIONS.contains(action)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "허용되지 않은 액션입니다: " + action);
            }
            if (("PUBLISH".equals(action) || "APPROVE".equals(action)) && !"CONTENT".equals(resource)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "PUBLISH/APPROVE 액션은 CONTENT 리소스에만 부여할 수 있습니다.");
            }
            if ("EXPORT_EXCEL".equals(action) && !Boolean.TRUE.equals(catalogRow.supportsExport())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        resource + " 리소스는 엑셀 다운로드를 지원하지 않아 EXPORT_EXCEL을 부여할 수 없습니다.");
            }
            if (!keys.add(resource + ":" + action)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "중복된 권한 항목입니다: " + resource + ":" + action);
            }
        }
        // 조회 없이 수정만 되는 반쪽 권한 방지: 액션이 있는 리소스는 READ를 함께 부여한다.
        Set<String> resources = new HashSet<>();
        for (String key : keys) {
            resources.add(key.substring(0, key.indexOf(':')));
        }
        for (String resource : resources) {
            keys.add(resource + ":READ");
        }
        mapper.deleteGroupPermissions(id);
        List<String> sorted = keys.stream().sorted().toList();
        for (String key : sorted) {
            int colon = key.indexOf(':');
            mapper.insertGroupPermission(id, key.substring(0, colon), key.substring(colon + 1));
        }
        rbacPermissionService.evictGroupPermissionCache();
        return new TenantGroupPermissionsResponse(
                id,
                group.code(),
                Boolean.TRUE.equals(group.enabled()),
                TenantGroupPermissionResponse.fromList(mapper.selectGroupPermissions(id)),
                TenantGroupPermissionCatalogResponse.fromList(List.copyOf(catalog.values())));
    }

    /**
     * 기본 그룹을 하나로 확정하고 레거시 {@code cms_user.group_id}를 동기화한다.
     * 우선순위: {@code preferredGroupId}(소속일 때) → 기존 기본 플래그 →
     * 레거시 기본 그룹(소속일 때) → 그룹 정렬 순서 첫 소속 → 없음(null).
     */
    private void normalizeDefaultGroup(String userId, Long preferredGroupId) {
        List<UserGroupMembershipInternalResponse> memberships = mapper.selectUserMemberships(userId);
        Long legacyGroupId = mapper.selectUserLegacyGroupId(userId);
        Long chosen = null;
        if (preferredGroupId != null
                && memberships.stream().anyMatch(m -> m.groupId().equals(preferredGroupId))) {
            chosen = preferredGroupId;
        }
        if (chosen == null) {
            for (UserGroupMembershipInternalResponse m : memberships) {
                if (Boolean.TRUE.equals(m.isDefault())) {
                    chosen = m.groupId();
                    break;
                }
            }
        }
        if (chosen == null && legacyGroupId != null
                && memberships.stream().anyMatch(m -> m.groupId().equals(legacyGroupId))) {
            chosen = legacyGroupId;
        }
        if (chosen == null && !memberships.isEmpty()) {
            chosen = memberships.get(0).groupId();
        }
        mapper.clearUserDefaultMemberships(userId);
        if (chosen != null) {
            mapper.setMembershipDefault(userId, chosen);
        }
        mapper.updateUserLegacyGroupId(userId, chosen);
    }

    /**
     * 그룹 추가 권한이 설정된 그룹은 구성원 변경·재활성화로 권한이 오갈 수
     * 있으므로 권한 관리자(RBAC_ADMIN UPDATE, 역할 또는 그룹 권한 경유)나
     * 최고 관리자만 허용한다.
     */
    private void requirePermissionAdminIfPrivileged(long groupId, UserPrincipal actor) {
        if (mapper.countGroupPermissions(groupId) == 0) {
            return;
        }
        if (actor != null && (ROLE_SUPER_ADMIN.equals(actor.role())
                || rbacPermissionService.hasPermission(actor.roleId(), "RBAC_ADMIN", "UPDATE")
                || rbacPermissionService.hasGroupPermission(actor.userId(), "RBAC_ADMIN", "UPDATE"))) {
            return;
        }
        throw new BusinessException(ErrorCode.ACCESS_DENIED,
                "그룹 권한이 설정된 그룹이라 구성원 변경과 재활성화는 권한 관리자"
                        + "(RBAC_ADMIN 수정 권한 보유자)만 할 수 있습니다.");
    }

    private void requireExistingUsers(List<String> userIds) {
        List<String> existing = mapper.selectExistingUserIds(userIds);
        Set<String> found = existing == null ? Set.of() : new HashSet<>(existing);
        List<String> missing = userIds.stream().filter(u -> !found.contains(u)).toList();
        if (!missing.isEmpty()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "존재하지 않는 사용자입니다: " + String.join(", ", missing));
        }
    }

    private static List<String> normalizeUserIds(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "추가할 사용자를 선택하세요.");
        }
        if (raw.size() > MAX_MEMBER_ADD_BATCH) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "한 번에 최대 " + MAX_MEMBER_ADD_BATCH + "명까지 추가할 수 있습니다.");
        }
        Set<String> seen = new LinkedHashSet<>();
        for (String userId : raw) {
            String normalized = normalizeUserId(userId);
            if (!seen.add(normalized)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "중복된 사용자 ID가 있습니다: " + normalized);
            }
        }
        return List.copyOf(seen);
    }

    private static String normalizeUserId(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자 ID는 필수입니다.");
        }
        String userId = raw.trim();
        if (userId.length() > 50) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자 ID가 너무 깁니다.");
        }
        return userId;
    }

    private TenantGroupInternalResponse findOrThrow(long id) {
        TenantGroupInternalResponse row = mapper.selectGroupById(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "그룹을 찾을 수 없습니다.");
        }
        return row;
    }

    private static String escapeLike(String raw) {
        if (raw == null) {
            return null;
        }
        return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
