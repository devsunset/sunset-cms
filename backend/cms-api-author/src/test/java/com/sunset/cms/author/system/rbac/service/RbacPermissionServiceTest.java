package com.sunset.cms.author.system.rbac.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.rbac.dto.request.RolePermissionBulkItemInternalRequest;
import com.sunset.cms.author.system.rbac.dto.response.RbacMenuItemResponse;
import com.sunset.cms.author.system.rbac.dto.response.RbacSessionResponse;
import com.sunset.cms.author.system.rbac.dto.response.CmsMenuInternalResponse;
import com.sunset.cms.author.system.rbac.mapper.RbacMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

/**
 * RBAC 권한 판정 특성 테스트.
 *
 * <p>개편 전 현재 동작을 고정하는 특성(characterization) 테스트이다. 고정하는 규칙 요약:
 * 권한 키는 {@code 리소스:액션} 문자열의 정확 일치로만 판정하고(와일드카드/계층 상속 없음),
 * 빈 입력은 무조건 거부하며, 역할별 권한 집합은 메모리 캐시에 보관되어 명시적 무효화 또는 TTL 만료 전까지
 * DB 변경이 반영되지 않고, 메뉴 매트릭스 동기화는 형식에 맞지 않는 키를 버린다.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RbacPermissionServiceTest {

    @Mock
    private RbacMapper rbacMapper;

    private RbacPermissionService service;

    @BeforeEach
    void setUp() {
        service = new RbacPermissionService(rbacMapper);
    }

    @Test
    void hasPermissionMatchesExactResourceActionKeyOnly() {
        when(rbacMapper.selectPermissionKeys("EDITOR"))
                .thenReturn(List.of("CONTENT:READ", "CONTENT:UPDATE", "ASSET:READ"));

        assertThat(service.hasPermission("EDITOR", "CONTENT", "READ")).isTrue();
        assertThat(service.hasPermission("EDITOR", "CONTENT", "DELETE")).isFalse();
        assertThat(service.hasPermission("EDITOR", "ASSET", "UPDATE")).isFalse();
        // 대소문자/부분 일치는 허용하지 않는다.
        assertThat(service.hasPermission("EDITOR", "content", "read")).isFalse();
        assertThat(service.hasPermission("EDITOR", "CONTENT", "REA")).isFalse();
    }

    @Test
    void hasPermissionRejectsBlankInputsWithoutDbLookup() {
        assertThat(service.hasPermission(null, "CONTENT", "READ")).isFalse();
        assertThat(service.hasPermission(" ", "CONTENT", "READ")).isFalse();
        assertThat(service.hasPermission("EDITOR", null, "READ")).isFalse();
        assertThat(service.hasPermission("EDITOR", "CONTENT", "")).isFalse();

        verify(rbacMapper, never()).selectPermissionKeys(anyString());
    }

    @Test
    void hasPermissionDeniesRoleWithNoPermissions() {
        when(rbacMapper.selectPermissionKeys("VIEWER")).thenReturn(null);
        when(rbacMapper.selectPermissionKeys("AUTHOR")).thenReturn(List.of());

        assertThat(service.hasPermission("VIEWER", "CONTENT", "READ")).isFalse();
        assertThat(service.hasPermission("AUTHOR", "CONTENT", "READ")).isFalse();
        assertThat(service.listPermissionKeys("VIEWER")).isEmpty();
    }

    @Test
    void permissionKeysAreCachedUntilEvicted() {
        when(rbacMapper.selectPermissionKeys("EDITOR"))
                .thenReturn(List.of("CONTENT:READ"))
                .thenReturn(List.of("CONTENT:READ", "CONTENT:DELETE"));

        assertThat(service.hasPermission("EDITOR", "CONTENT", "DELETE")).isFalse();
        // 캐시 적중: 두 번째 판정에서도 DB를 다시 조회하지 않으므로 변경이 반영되지 않는다.
        assertThat(service.hasPermission("EDITOR", "CONTENT", "DELETE")).isFalse();
        verify(rbacMapper, times(1)).selectPermissionKeys("EDITOR");

        service.evictCacheForRole("EDITOR");
        assertThat(service.hasPermission("EDITOR", "CONTENT", "DELETE")).isTrue();
        verify(rbacMapper, times(2)).selectPermissionKeys("EDITOR");
    }

    @Test
    void permissionCacheExpiresAfterTtlAndReflectsRevocation() {
        // 수정 고정: TTL이 지나면 DB를 다시 조회하므로 권한 회수가 재기동 없이 반영된다.
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
        Clock clock = new Clock() {
            @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
            @Override public Clock withZone(ZoneId zone) { return this; }
            @Override public Instant instant() { return now.get(); }
        };
        RbacPermissionService ttlService =
                new RbacPermissionService(rbacMapper, Duration.ofSeconds(60), clock);
        when(rbacMapper.selectPermissionKeys("EDITOR"))
                .thenReturn(List.of("CONTENT:DELETE"))
                .thenReturn(List.of());

        assertThat(ttlService.hasPermission("EDITOR", "CONTENT", "DELETE")).isTrue();
        now.set(now.get().plusSeconds(59));
        assertThat(ttlService.hasPermission("EDITOR", "CONTENT", "DELETE")).isTrue();
        verify(rbacMapper, times(1)).selectPermissionKeys("EDITOR");

        now.set(now.get().plusSeconds(2));
        assertThat(ttlService.hasPermission("EDITOR", "CONTENT", "DELETE")).isFalse();
        verify(rbacMapper, times(2)).selectPermissionKeys("EDITOR");
    }

    @Test
    void listPermissionKeysReturnsSortedKeys() {
        when(rbacMapper.selectPermissionKeys("EDITOR"))
                .thenReturn(List.of("CONTENT:UPDATE", "ASSET:READ", "CONTENT:READ"));

        assertThat(service.listPermissionKeys("EDITOR"))
                .containsExactly("ASSET:READ", "CONTENT:READ", "CONTENT:UPDATE");
    }

    @Test
    void syncRolePermissionsParsesKeysAndDropsMalformedOnes() {
        when(rbacMapper.selectAggregatedPermissionKeysFromMenu("EDITOR"))
                .thenReturn(List.of("CONTENT:READ", "MALFORMED", ":READ", "CONTENT:", " ", "ASSET:DELETE"));

        service.syncRolePermissionsFromMenuMatrix("EDITOR");

        verify(rbacMapper).deleteMenuRolePermissionsByRole("EDITOR");
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<RolePermissionBulkItemInternalRequest>> captor = ArgumentCaptor.forClass(List.class);
        verify(rbacMapper).insertRolePermissionsBulk(eq("EDITOR"), captor.capture());
        assertThat(captor.getValue()).containsExactly(
                new RolePermissionBulkItemInternalRequest("CONTENT", "READ"),
                new RolePermissionBulkItemInternalRequest("ASSET", "DELETE"));
    }

    @Test
    void syncRolePermissionsWithNoMenuKeysOnlyDeletesAndEvictsCache() {
        when(rbacMapper.selectPermissionKeys("EDITOR"))
                .thenReturn(List.of("CONTENT:READ"))
                .thenReturn(List.of());
        when(rbacMapper.selectAggregatedPermissionKeysFromMenu("EDITOR")).thenReturn(List.of());

        assertThat(service.hasPermission("EDITOR", "CONTENT", "READ")).isTrue();
        service.syncRolePermissionsFromMenuMatrix("EDITOR");

        verify(rbacMapper).deleteMenuRolePermissionsByRole("EDITOR");
        verify(rbacMapper, never()).insertRolePermissionsBulk(eq("EDITOR"), anyList());
        // 동기화가 캐시를 무효화하므로 이후 판정은 DB를 다시 조회해 거부된다.
        assertThat(service.hasPermission("EDITOR", "CONTENT", "READ")).isFalse();
        verify(rbacMapper, times(2)).selectPermissionKeys("EDITOR");
    }

    @Test
    void resolveSessionReturnsMenusPermissionsAndSuperAdminFlag() {
        when(rbacMapper.selectMenusForRoleAccessible("EDITOR")).thenReturn(List.of());
        when(rbacMapper.selectPermissionKeys("EDITOR")).thenReturn(List.of("CONTENT:READ"));
        UserPrincipal principal = new UserPrincipal("user1", "사용자", "ROLE_EDITOR", "EDITOR", false);
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(principal, null, List.of());

        RbacSessionResponse response = service.resolveSession(authentication, false);

        assertThat(response.menus()).isEmpty();
        assertThat(response.permissionKeys()).containsExactly("CONTENT:READ");
        assertThat(response.superAdmin()).isFalse();
    }

    @Test
    void resolveSessionRejectsNonPrincipalAndMissingRole() {
        UsernamePasswordAuthenticationToken anonymous =
                new UsernamePasswordAuthenticationToken("anonymousUser", null, List.of());
        assertThatThrownBy(() -> service.resolveSession(anonymous, false))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));

        UserPrincipal noRole = new UserPrincipal("user1", "사용자", "ROLE_EDITOR", " ", false);
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(noRole, null, List.of());
        assertThatThrownBy(() -> service.resolveSession(authentication, false))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));
    }

    @Test
    void listMenusForRoleFiltersDisabledAndAppliesDefaults() {
        when(rbacMapper.selectMenusForRoleAccessible("EDITOR")).thenReturn(List.of(
                new CmsMenuInternalResponse(1L, "콘텐츠", 1, 1, "콘텐츠 목록", "/contents", "icon", null,
                        true, true, "CONTENT", "READ", null, false),
                new CmsMenuInternalResponse(2L, "콘텐츠", 1, 2, "비활성 메뉴", "/off", "icon", "설명",
                        false, true, "CONTENT", "READ", "EXACT", false)));

        List<RbacMenuItemResponse> menus = service.listMenusForRole("EDITOR");

        assertThat(menus).hasSize(1);
        assertThat(menus.get(0).label()).isEqualTo("콘텐츠 목록");
        assertThat(menus.get(0).description()).isEmpty();
        assertThat(menus.get(0).matchMode()).isEqualTo("PREFIX");
    }

    @Test
    void groupPermissionKeysAreCachedUntilEvicted() {
        when(rbacMapper.selectGroupPermissionKeys("user1"))
                .thenReturn(List.of("CONTENT:UPDATE"))
                .thenReturn(List.of());

        assertThat(service.hasGroupPermission("user1", "CONTENT", "UPDATE")).isTrue();
        assertThat(service.hasGroupPermission("user1", "CONTENT", "UPDATE")).isTrue();
        verify(rbacMapper, times(1)).selectGroupPermissionKeys("user1");

        service.evictGroupPermissionCache();
        assertThat(service.hasGroupPermission("user1", "CONTENT", "UPDATE")).isFalse();
        assertThat(service.hasGroupPermission(" ", "CONTENT", "UPDATE")).isFalse();
    }

    @Test
    void resolveSessionMergesGroupPermissionKeysAndMenus() {
        UserPrincipal principal = new UserPrincipal("user1", "사용자", "ROLE_VIEWER", "VIEWER", false);
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(principal, null, List.of());
        when(rbacMapper.selectPermissionKeys("VIEWER")).thenReturn(List.of("DASHBOARD:READ"));
        when(rbacMapper.selectGroupPermissionKeys("user1"))
                .thenReturn(List.of("CONTENT:READ", "CONTENT:UPDATE"));
        when(rbacMapper.selectMenusForRoleAccessible("VIEWER")).thenReturn(List.of(
                new CmsMenuInternalResponse(1L, "대시보드", 1, 1, "대시보드", "/dashboard", "icon", "",
                        true, true, "DASHBOARD", "READ", "EXACT", false)));
        when(rbacMapper.selectAllMenusForAdmin()).thenReturn(List.of(
                new CmsMenuInternalResponse(1L, "대시보드", 1, 1, "대시보드", "/dashboard", "icon", "",
                        true, true, "DASHBOARD", "READ", "EXACT", false),
                new CmsMenuInternalResponse(2L, "콘텐츠 관리", 2, 1, "콘텐츠 목록", "/contents", "icon", "",
                        true, true, "CONTENT", "READ", "PREFIX", false),
                new CmsMenuInternalResponse(3L, "시스템 관리", 6, 1, "사용자 관리", "/users", "icon", "",
                        true, true, "USER_ADMIN", "READ", "PREFIX", false)));

        RbacSessionResponse response = service.resolveSession(authentication, false);

        // 그룹 권한 키가 세션에 합쳐지고, 진입 조건을 충족한 메뉴만 추가로 노출된다.
        assertThat(response.permissionKeys())
                .containsExactly("CONTENT:READ", "CONTENT:UPDATE", "DASHBOARD:READ");
        assertThat(response.menus()).extracting(RbacMenuItemResponse::href)
                .containsExactly("/dashboard", "/contents");
    }
}
