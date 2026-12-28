package com.sunset.cms.author.system.group.service;

import com.sunset.cms.author.system.group.dto.params.TenantGroupInsertParams;
import com.sunset.cms.author.system.group.dto.params.TenantGroupPatchParams;
import com.sunset.cms.author.system.group.dto.request.TenantGroupCreateRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupMemberAddRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPermissionsRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupReorderRequest;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberChangeResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionsResponse;
import com.sunset.cms.author.system.group.dto.row.TenantGroupCandidateRow;
import com.sunset.cms.author.system.group.dto.row.TenantGroupMemberRow;
import com.sunset.cms.author.system.group.dto.row.TenantGroupPermissionCatalogRow;
import com.sunset.cms.author.system.group.dto.row.TenantGroupRow;
import com.sunset.cms.author.system.group.dto.row.UserGroupMembershipRow;
import com.sunset.cms.author.system.group.mapper.TenantGroupMapper;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.common.dto.response.SearchResult;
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
 * TenantGroupService 클래스.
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
public class TenantGroupService {

    static final String TENANT_GROUP_KEY = "TENANT_GROUP";
    static final String ASSET_GROUP_KEY = "ASSET_TENANT_GROUP";

    /** DB `ck_cms_common_code_item_code_format` 과 동일: 대문자 영문·언더스코어만, 1~49자 */
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z_]{1,49}$");
    private static final Set<String> SORTABLE = Set.of(
            "code", "name", "sortOrder", "memberCount", "assetCount", "createdAt", "updatedAt");
    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 500;
    private static final int MAX_MEMBER_ADD_BATCH = 100;
    private static final int MAX_GROUP_PERMISSIONS = 300;
    private static final Set<String> PERMISSION_ACTIONS =
            Set.of("READ", "CREATE", "UPDATE", "DELETE", "EXPORT_EXCEL");
    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private final TenantGroupMapper mapper;
    private final RbacPermissionService rbacPermissionService;

    @Transactional(readOnly = true)
    public SearchResult<TenantGroupRow> search(
            Boolean enabled, String searchText, String sortBy, String sortDir, int page, int size) {
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = escapeLike(CommonUtil.blankToNull(searchText));
        String safeSortBy = sortBy != null && SORTABLE.contains(sortBy) ? sortBy : "sortOrder";
        String safeSortDir = "desc".equalsIgnoreCase(sortDir) ? "desc" : "asc";
        long total = mapper.countGroups(enabled, st);
        List<TenantGroupRow> items = mapper.selectGroupsPaged(
                enabled, st, safeSortBy, safeSortDir, safePage * safeSize, safeSize);
        return SearchResult.of(total, safePage, safeSize, items);
    }

    @Transactional(readOnly = true)
    public TenantGroupRow get(long id) {
        return findOrThrow(id);
    }

    @Transactional
    public TenantGroupRow create(TenantGroupCreateRequest req) {
        String code = normalizeCode(req.code());
        String name = normalizeName(req.name());
        String description = CommonUtil.blankToNull(req.description());
        boolean enabled = req.enabled() == null || req.enabled();
        int sortOrder = req.sortOrder() == null
                ? mapper.selectNextSortOrder(TENANT_GROUP_KEY)
                : normalizeSortOrder(req.sortOrder());
        if (mapper.selectItemIdByGroupKeyAndCode(TENANT_GROUP_KEY, code) != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 존재하는 그룹 코드입니다: " + code);
        }
        long tenantCodeGroupId = requireCodeGroupId(TENANT_GROUP_KEY);
        long assetCodeGroupId = requireCodeGroupId(ASSET_GROUP_KEY);
        mapper.insertItem(new TenantGroupInsertParams(
                tenantCodeGroupId, code, name, description, enabled, sortOrder));
        syncMirrorOnCreate(assetCodeGroupId, code, name, description, enabled, sortOrder);
        Long createdId = mapper.selectItemIdByGroupKeyAndCode(TENANT_GROUP_KEY, code);
        if (createdId == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "그룹 생성 후 조회에 실패했습니다.");
        }
        return findOrThrow(createdId);
    }

    @Transactional
    public TenantGroupRow patch(long id, TenantGroupPatchRequest req, UserPrincipal actor) {
        TenantGroupRow existing = findOrThrow(id);
        // 미사용 그룹을 다시 켜면 그룹 추가 권한이 즉시 되살아나므로 권한 관리자만 허용한다.
        if (!Boolean.TRUE.equals(existing.enabled()) && Boolean.TRUE.equals(req.enabled())) {
            requirePermissionAdminIfPrivileged(id, actor);
        }
        if (req.code() != null && !normalizeCode(req.code()).equals(existing.code())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "그룹 코드는 자산 저장 경로와 연결되어 있어 변경할 수 없습니다. "
                            + "새 그룹을 만들고 소속을 옮긴 뒤 기존 그룹을 비활성화하세요.");
        }
        boolean nameTouched = req.name() != null;
        String name = nameTouched ? normalizeName(req.name()) : null;
        boolean descriptionTouched = req.description() != null;
        String description = CommonUtil.blankToNull(req.description());
        Integer sortOrder = req.sortOrder() == null ? null : normalizeSortOrder(req.sortOrder());
        TenantGroupPatchParams params = new TenantGroupPatchParams(
                id, name, nameTouched, description, descriptionTouched, req.enabled(), sortOrder);
        if (mapper.updateItemPatch(params) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        syncMirrorOnPatch(existing, params);
        if (req.enabled() != null && !req.enabled().equals(existing.enabled())) {
            rbacPermissionService.evictGroupPermissionCache();
        }
        return findOrThrow(id);
    }

    @Transactional
    public void delete(long id) {
        TenantGroupRow existing = findOrThrow(id);
        long mirrorChildren = mapper.countMirrorChildren(existing.code());
        long pendingRequests = mapper.countPendingAccountRequests(id);
        List<String> blockers = new ArrayList<>();
        if (existing.memberCount() > 0) {
            blockers.add("소속 사용자 " + existing.memberCount() + "명");
        }
        if (existing.assetCount() > 0) {
            blockers.add("자산 " + existing.assetCount() + "건(휴지통 포함)");
        }
        if (existing.childCount() + mirrorChildren > 0) {
            blockers.add("하위 코드 " + (existing.childCount() + mirrorChildren) + "개");
        }
        if (pendingRequests > 0) {
            blockers.add("승인 대기 계정 신청 " + pendingRequests + "건");
        }
        if (!blockers.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "사용 중인 그룹은 삭제할 수 없습니다: " + String.join(", ", blockers)
                            + ". 먼저 소속·자산을 옮기거나, 그룹을 비활성화해 신규 소속과 업로드를 막으세요.");
        }
        Long mirrorId = mapper.selectItemIdByGroupKeyAndCode(ASSET_GROUP_KEY, existing.code());
        if (mirrorId != null) {
            mapper.deleteItem(mirrorId);
        }
        if (mapper.deleteItem(id) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        // 그룹 권한 행은 FK CASCADE로 함께 지워진다.
        rbacPermissionService.evictGroupPermissionCache();
    }

    @Transactional
    public void reorder(TenantGroupReorderRequest req) {
        List<Long> orderedIds = req.orderedIds();
        validateOrderedIds(orderedIds);
        for (int i = 0; i < orderedIds.size(); i++) {
            TenantGroupRow row = findOrThrow(orderedIds.get(i));
            mapper.updateItemSortOrder(row.id(), i);
            Long mirrorId = mapper.selectItemIdByGroupKeyAndCode(ASSET_GROUP_KEY, row.code());
            if (mirrorId != null) {
                mapper.updateItemSortOrder(mirrorId, i);
            }
        }
    }

    @Transactional(readOnly = true)
    public SearchResult<TenantGroupMemberRow> members(long id, String searchText, int page, int size) {
        findOrThrow(id);
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = escapeLike(CommonUtil.blankToNull(searchText));
        long total = mapper.countMembers(id, st);
        List<TenantGroupMemberRow> items = mapper.selectMembersPaged(id, st, safePage * safeSize, safeSize);
        return SearchResult.of(total, safePage, safeSize, items);
    }


    @Transactional(readOnly = true)
    public SearchResult<TenantGroupCandidateRow> candidates(
            long id, String searchText, int page, int size) {
        findOrThrow(id);
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = escapeLike(CommonUtil.blankToNull(searchText));
        long total = mapper.countCandidates(id, st);
        List<TenantGroupCandidateRow> items =
                mapper.selectCandidatesPaged(id, st, safePage * safeSize, safeSize);
        return SearchResult.of(total, safePage, safeSize, items);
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
        TenantGroupRow group = findOrThrow(id);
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
            List<UserGroupMembershipRow> memberships = mapper.selectUserMemberships(userId);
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
        List<UserGroupMembershipRow> memberships = mapper.selectUserMemberships(target);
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
        TenantGroupRow group = findOrThrow(id);
        requirePermissionAdminIfPrivileged(id, actor);
        if (!Boolean.TRUE.equals(group.enabled())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "미사용 그룹은 기본 그룹으로 지정할 수 없습니다. 먼저 그룹을 사용으로 바꾸세요.");
        }
        String target = normalizeUserId(userId);
        requireExistingUsers(List.of(target));
        List<UserGroupMembershipRow> memberships = mapper.selectUserMemberships(target);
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
        TenantGroupRow group = findOrThrow(id);
        return new TenantGroupPermissionsResponse(
                id,
                group.code(),
                Boolean.TRUE.equals(group.enabled()),
                mapper.selectGroupPermissions(id),
                mapper.selectPermissionCatalog());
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
        TenantGroupRow group = findOrThrow(id);
        if (req.permissions() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "permissions는 필수입니다.");
        }
        if (req.permissions().size() > MAX_GROUP_PERMISSIONS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "그룹 권한은 최대 " + MAX_GROUP_PERMISSIONS + "건까지 설정할 수 있습니다.");
        }
        Map<String, TenantGroupPermissionCatalogRow> catalog = new LinkedHashMap<>();
        for (TenantGroupPermissionCatalogRow row : mapper.selectPermissionCatalog()) {
            catalog.put(row.resourceCode(), row);
        }
        Set<String> keys = new LinkedHashSet<>();
        for (TenantGroupPermissionsRequest.PermissionItem item : req.permissions()) {
            if (item == null || item.resourceCode() == null || item.action() == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "권한 항목이 비어 있습니다.");
            }
            String resource = item.resourceCode().trim().toUpperCase(Locale.ROOT);
            String action = item.action().trim().toUpperCase(Locale.ROOT);
            TenantGroupPermissionCatalogRow catalogRow = catalog.get(resource);
            if (catalogRow == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "부여할 수 없는 리소스입니다: " + resource);
            }
            if (!PERMISSION_ACTIONS.contains(action)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "허용되지 않은 액션입니다: " + action);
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
                mapper.selectGroupPermissions(id),
                List.copyOf(catalog.values()));
    }

    /**
     * 기본 그룹을 하나로 확정하고 레거시 {@code cms_user.group_id}를 동기화한다.
     * 우선순위: {@code preferredGroupId}(소속일 때) → 기존 기본 플래그 →
     * 레거시 기본 그룹(소속일 때) → 그룹 정렬 순서 첫 소속 → 없음(null).
     */
    private void normalizeDefaultGroup(String userId, Long preferredGroupId) {
        List<UserGroupMembershipRow> memberships = mapper.selectUserMemberships(userId);
        Long legacyGroupId = mapper.selectUserLegacyGroupId(userId);
        Long chosen = null;
        if (preferredGroupId != null
                && memberships.stream().anyMatch(m -> m.groupId().equals(preferredGroupId))) {
            chosen = preferredGroupId;
        }
        if (chosen == null) {
            for (UserGroupMembershipRow m : memberships) {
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

    private TenantGroupRow findOrThrow(long id) {
        TenantGroupRow row = mapper.selectGroupById(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "그룹을 찾을 수 없습니다.");
        }
        return row;
    }

    private long requireCodeGroupId(String groupKey) {
        Long id = mapper.selectCodeGroupIdByKey(groupKey);
        if (id == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR,
                    "공통 코드 " + groupKey + "가 없습니다. 초기 데이터(마이그레이션)를 확인하세요.");
        }
        return id;
    }

    /**
     * 자산 저장소 그룹 동일 코드 항목을 맞춘다. 공통코드 화면에서 먼저 만들어진
     * 고아 항목이 있으면 새로 만들지 않고 그룹 값으로 동기화해 재사용한다.
     */
    private void syncMirrorOnCreate(
            long assetCodeGroupId, String code, String name, String description, boolean enabled, int sortOrder) {
        Long mirrorId = mapper.selectItemIdByGroupKeyAndCode(ASSET_GROUP_KEY, code);
        if (mirrorId == null) {
            mapper.insertItem(new TenantGroupInsertParams(
                    assetCodeGroupId, code, name, description, enabled, sortOrder));
            return;
        }
        mapper.updateItemPatch(new TenantGroupPatchParams(
                mirrorId, name, true, description, true, enabled, sortOrder));
    }

    /** 수정 시 자산 저장소 그룹 항목이 없으면 최종 값으로 만들어 쌍을 복구한다. */
    private void syncMirrorOnPatch(TenantGroupRow existing, TenantGroupPatchParams params) {
        Long mirrorId = mapper.selectItemIdByGroupKeyAndCode(ASSET_GROUP_KEY, existing.code());
        if (mirrorId == null) {
            long assetCodeGroupId = requireCodeGroupId(ASSET_GROUP_KEY);
            mapper.insertItem(new TenantGroupInsertParams(
                    assetCodeGroupId,
                    existing.code(),
                    params.nameTouched() ? params.name() : existing.name(),
                    params.descriptionTouched() ? params.description() : existing.description(),
                    params.enabled() != null ? params.enabled() : Boolean.TRUE.equals(existing.enabled()),
                    params.sortOrder() != null ? params.sortOrder() : existing.sortOrder()));
            return;
        }
        mapper.updateItemPatch(new TenantGroupPatchParams(
                mirrorId,
                params.name(), params.nameTouched(),
                params.description(), params.descriptionTouched(),
                params.enabled(), params.sortOrder()));
    }

    private static void validateOrderedIds(List<Long> orderedIds) {
        if (orderedIds == null || orderedIds.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds는 비어 있을 수 없습니다.");
        }
        Set<Long> seen = new HashSet<>();
        for (Long id : orderedIds) {
            if (id == null || !seen.add(id)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds에 null 또는 중복된 ID가 있습니다.");
            }
        }
    }

    private static String normalizeCode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "그룹 코드는 필수입니다.");
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(code).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "그룹 코드는 대문자 영문과 언더스코어(_)만 사용할 수 있습니다. (1~49자, 예: SALES_TEAM)");
        }
        return code;
    }

    private static String normalizeName(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "그룹명은 필수입니다.");
        }
        return raw.trim();
    }

    private static int normalizeSortOrder(Integer sortOrder) {
        if (sortOrder == null || sortOrder < 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "정렬 순서는 0 이상이어야 합니다.");
        }
        return sortOrder;
    }

    /** LIKE 와일드카드(%·_)가 검색어에 들어와도 패턴으로 동작하지 않게 이스케이프한다. */
    private static String escapeLike(String raw) {
        if (raw == null) {
            return null;
        }
        return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
