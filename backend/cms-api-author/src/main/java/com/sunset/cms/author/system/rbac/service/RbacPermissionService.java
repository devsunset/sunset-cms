package com.sunset.cms.author.system.rbac.service;

import com.sunset.cms.author.system.rbac.dto.response.CmsMenuResponse;

import com.sunset.cms.author.system.rbac.dto.response.RbacSessionResponse;
import com.sunset.cms.author.system.rbac.dto.response.CmsMenuInternalResponse;
import com.sunset.cms.author.system.rbac.dto.request.RolePermissionBulkItemInternalRequest;
import com.sunset.cms.author.system.rbac.dto.response.RbacMenuItemResponse;
import com.sunset.cms.author.system.rbac.mapper.RbacMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * DB 기반 역할·권한 조회.
 *
 * <p>역할별 권한 키 집합은 메모리 캐시에 보관한다. 같은 인스턴스에서 매트릭스를 저장하면
 * {@link #syncRolePermissionsFromMenuMatrix(String)}가 즉시 무효화하고, 다른 인스턴스/직접 DB 변경은
 * TTL({@code cms.rbac.permission-cache-ttl-seconds}, 기본 60초) 안에 반영된다.
 * TTL이 없으면 권한 회수가 재기동 전까지 반영되지 않는 보안 문제가 있었다.</p>
 *
 * <p>그룹(테넌트) 추가 권한({@code cms_group_permission})은 사용자별로 같은 TTL 캐시에
 * 보관한다. 그룹 권한·구성원을 같은 인스턴스에서 바꾸면 그룹 관리 서비스가
 * {@link #evictGroupPermissionCache()}로 즉시 무효화한다.</p>
 */
@Service
public class RbacPermissionService {

    static final Duration DEFAULT_CACHE_TTL = Duration.ofSeconds(60);

    private record CachedPermissions(Set<String> keys, Instant expiresAt) {
    }

    private final RbacMapper rbacMapper;
    private final Duration cacheTtl;
    private final Clock clock;
    private final ConcurrentHashMap<String, CachedPermissions> permissionCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CachedPermissions> groupPermissionCache = new ConcurrentHashMap<>();

    @Autowired
    public RbacPermissionService(
            RbacMapper rbacMapper,
            @Value("${cms.rbac.permission-cache-ttl-seconds:60}") long cacheTtlSeconds) {
        this(rbacMapper, Duration.ofSeconds(Math.max(1, cacheTtlSeconds)), Clock.systemUTC());
    }

    public RbacPermissionService(RbacMapper rbacMapper) {
        this(rbacMapper, DEFAULT_CACHE_TTL, Clock.systemUTC());
    }

    RbacPermissionService(RbacMapper rbacMapper, Duration cacheTtl, Clock clock) {
        this.rbacMapper = rbacMapper;
        this.cacheTtl = cacheTtl;
        this.clock = clock;
    }

    private Set<String> permissionKeys(String roleId) {
        Instant now = clock.instant();
        CachedPermissions cached = permissionCache.get(roleId);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.keys();
        }
        Set<String> loaded = loadPermissionKeys(roleId);
        permissionCache.put(roleId, new CachedPermissions(loaded, now.plus(cacheTtl)));
        return loaded;
    }

    public boolean hasPermission(String roleId, String resourceCode, String action) {
        if (roleId == null || roleId.isBlank() || resourceCode == null || resourceCode.isBlank() || action == null
                || action.isBlank()) {
            return false;
        }
        return permissionKeys(roleId).contains(resourceCode + ":" + action);
    }

    private Set<String> loadPermissionKeys(String roleId) {
        if (roleId == null || roleId.isBlank()) {
            return Set.of();
        }
        List<String> list = rbacMapper.selectPermissionKeys(roleId);
        if (list == null || list.isEmpty()) {
            return Set.of();
        }
        return Collections.unmodifiableSet(new HashSet<>(list));
    }

    /** 권한 변경 후 같은 인스턴스에 즉시 반영하기 위한 무효화. */
    public void evictCacheForRole(String roleId) {
        if (roleId != null) {
            permissionCache.remove(roleId);
        }
    }

    private Set<String> groupPermissionKeys(String userId) {
        Instant now = clock.instant();
        CachedPermissions cached = groupPermissionCache.get(userId);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.keys();
        }
        List<String> list = rbacMapper.selectGroupPermissionKeys(userId);
        Set<String> loaded = list == null || list.isEmpty()
                ? Set.of()
                : Collections.unmodifiableSet(new HashSet<>(list));
        groupPermissionCache.put(userId, new CachedPermissions(loaded, now.plus(cacheTtl)));
        return loaded;
    }

    /** 소속 그룹(사용 중인 그룹만)이 부여한 추가 권한 보유 여부. */
    public boolean hasGroupPermission(String userId, String resourceCode, String action) {
        if (userId == null || userId.isBlank() || resourceCode == null || resourceCode.isBlank()
                || action == null || action.isBlank()) {
            return false;
        }
        return groupPermissionKeys(userId).contains(resourceCode + ":" + action);
    }

    public List<String> listGroupPermissionKeys(String userId) {
        if (userId == null || userId.isBlank()) {
            return List.of();
        }
        return groupPermissionKeys(userId).stream().sorted().toList();
    }

    /** 그룹 권한·구성원 변경 후 같은 인스턴스에 즉시 반영하기 위한 무효화(전체). */
    public void evictGroupPermissionCache() {
        groupPermissionCache.clear();
    }

    /** 특정 사용자의 그룹 소속 변경 후 무효화. */
    public void evictGroupPermissionCacheForUser(String userId) {
        if (userId != null) {
            groupPermissionCache.remove(userId);
        }
    }

    /**
     * cms_role_menu_access / cms_role_menu_action 기준으로 메뉴 resource_code에
     * 해당하는 cms_role_permission을 재구성한다. 메뉴로 표현되지 않는 코드는 보존한다.
     */
    public void syncRolePermissionsFromMenuMatrix(String roleId) {
        rbacMapper.deleteMenuRolePermissionsByRole(roleId);
        List<String> keys = rbacMapper.selectAggregatedPermissionKeysFromMenu(roleId);
        if (keys == null || keys.isEmpty()) {
            evictCacheForRole(roleId);
            return;
        }
        List<RolePermissionBulkItemInternalRequest> items = keys.stream()
                .filter(key -> key != null && !key.isBlank())
                .map(key -> {
                    int colon = key.indexOf(':');
                    if (colon <= 0 || colon >= key.length() - 1) {
                        return null;
                    }
                    return new RolePermissionBulkItemInternalRequest(key.substring(0, colon), key.substring(colon + 1));
                })
                .filter(Objects::nonNull)
                .toList();
        if (!items.isEmpty()) {
            rbacMapper.insertRolePermissionsBulk(roleId, items);
        }
        evictCacheForRole(roleId);
    }

    public List<String> listPermissionKeys(String roleId) {
        if (roleId == null || roleId.isBlank()) {
            return List.of();
        }
        return permissionKeys(roleId).stream().sorted().toList();
    }

    /**
     * 현재 세션 사용자의 RBAC 메뉴·권한 요약(컨트롤러는 위임만).
     */
    public RbacSessionResponse resolveSession(Authentication authentication, boolean superAdmin) {
        if (!(authentication.getPrincipal() instanceof UserPrincipal)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        String roleId = principal.roleId();
        if (roleId == null || roleId.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "역할 정보가 없습니다.");
        }
        Set<String> groupKeys = principal.userId() == null || principal.userId().isBlank()
                ? Set.of()
                : groupPermissionKeys(principal.userId());
        Set<String> allKeys = new HashSet<>(permissionKeys(roleId));
        allKeys.addAll(groupKeys);
        return new RbacSessionResponse(
                listMenusForSession(roleId, groupKeys),
                allKeys.stream().sorted().toList(),
                superAdmin);
    }

    public List<RbacMenuItemResponse> listMenusForRole(String roleId) {
        return toMenuItems(rbacMapper.selectMenusForRoleAccessible(roleId));
    }

    /**
     * 세션 메뉴: 역할 메뉴 접근에 더해, 그룹 추가 권한이 메뉴 진입 조건
     * (resource_code + required_action)을 충족하면 그 메뉴도 노출한다.
     * 권한만 있고 메뉴가 안 보이면 화면 진입이 막히는 반쪽 상태가 된다.
     */
    private List<RbacMenuItemResponse> listMenusForSession(String roleId, Set<String> groupKeys) {
        Map<Long, CmsMenuInternalResponse> byId = new LinkedHashMap<>();
        List<CmsMenuInternalResponse> roleRows = rbacMapper.selectMenusForRoleAccessible(roleId);
        if (roleRows != null) {
            for (CmsMenuInternalResponse row : roleRows) {
                if (row.enabled()) {
                    byId.put(row.id(), row);
                }
            }
        }
        if (!groupKeys.isEmpty()) {
            List<CmsMenuInternalResponse> allRows = rbacMapper.selectAllMenusForAdmin();
            if (allRows != null) {
                for (CmsMenuInternalResponse row : allRows) {
                    if (row.enabled() && row.sidebarVisible()
                            && groupKeys.contains(row.resourceCode() + ":" + row.requiredAction())) {
                        byId.putIfAbsent(row.id(), row);
                    }
                }
            }
        }
        List<CmsMenuInternalResponse> merged = new ArrayList<>(byId.values());
        merged.sort(Comparator.comparingInt(CmsMenuInternalResponse::groupSortOrder)
                .thenComparingInt(CmsMenuInternalResponse::sortOrder)
                .thenComparing(CmsMenuInternalResponse::id));
        return toMenuItems(merged);
    }

    private List<RbacMenuItemResponse> toMenuItems(List<CmsMenuInternalResponse> rows) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<RbacMenuItemResponse> out = new ArrayList<>();
        for (CmsMenuInternalResponse row : rows) {
            if (!row.enabled()) {
                continue;
            }
            String matchMode = row.matchMode() != null && !row.matchMode().isBlank() ? row.matchMode() : "PREFIX";
            out.add(new RbacMenuItemResponse(
                    row.id(),
                    row.groupLabel(),
                    row.groupSortOrder(),
                    row.sortOrder(),
                    row.label(),
                    row.href(),
                    row.iconKey(),
                    row.description() != null ? row.description() : "",
                    row.resourceCode(),
                    row.requiredAction(),
                    matchMode,
                    row.supportsExcelExport()));
        }
        return Collections.unmodifiableList(out);
    }
}
