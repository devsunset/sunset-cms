package com.sunset.cms.author.system.rbac.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * {@code @PreAuthorize("@perm...")} 판정 빈 특성 테스트.
 *
 * <p>개편 전 현재 동작을 고정하는 특성(characterization) 테스트이다. 고정하는 규칙 요약:
 * 미인증/비(非)사용자 principal은 무조건 거부하고, {@code has()}는 최고 관리자만 DB 권한 판정을
 * 우회하며(docs/operations/rbac-super-admin.md 결정), 그 외 역할은 DB 판정을 거치고,
 * {@code isSuperAdmin()}은 principal의 역할 문자열이 정확히 {@code ROLE_SUPER_ADMIN}일 때만 참이고,
 * 다른 사용자 행 접근은 본인이거나 최고 관리자일 때만 허용된다.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PermBeanTest {

    @Mock
    private RbacPermissionService rbacPermissionService;

    private PermBean permBean;

    @BeforeEach
    void setUp() {
        permBean = new PermBean(rbacPermissionService);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAs(String userId, String role, String roleId) {
        UserPrincipal principal = new UserPrincipal(userId, "사용자", role, roleId, false);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
    }

    @Test
    void hasDelegatesToDbPermissionByRoleId() {
        authenticateAs("user1", "ROLE_EDITOR", "EDITOR");
        when(rbacPermissionService.hasPermission("EDITOR", "CONTENT", "UPDATE")).thenReturn(true);
        when(rbacPermissionService.hasPermission("EDITOR", "CONTENT", "DELETE")).thenReturn(false);

        assertThat(permBean.has("CONTENT", "UPDATE")).isTrue();
        assertThat(permBean.has("CONTENT", "DELETE")).isFalse();
        verify(rbacPermissionService).hasPermission("EDITOR", "CONTENT", "UPDATE");
    }

    @Test
    void hasDeniesUnauthenticatedAndAnonymousPrincipal() {
        // 인증 정보 자체가 없는 경우
        assertThat(permBean.has("CONTENT", "READ")).isFalse();
        assertThat(permBean.isSuperAdmin()).isFalse();

        // UserPrincipal이 아닌 principal(익명 등)인 경우
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("anonymousUser", null, List.of()));
        assertThat(permBean.has("CONTENT", "READ")).isFalse();

        verify(rbacPermissionService, never())
                .hasPermission(anyString(),
                        anyString(),
                        anyString());
    }

    @Test
    void hasBypassesDbCheckForSuperAdmin() {
        // 결정 고정(docs/operations/rbac-super-admin.md): 최고 관리자는 권한 테이블 행이 없어도 통과한다.
        // 시드 의도가 전 권한 부여이고, RBAC 관리 API 자체가 has()로 보호되어 행이 지워지면 영구 잠금이 된다.
        authenticateAs("admin1", "ROLE_SUPER_ADMIN", "SUPER_ADMIN");
        when(rbacPermissionService.hasPermission("SUPER_ADMIN", "CONTENT", "DELETE")).thenReturn(false);

        assertThat(permBean.isSuperAdmin()).isTrue();
        assertThat(permBean.has("CONTENT", "DELETE")).isTrue();
        // 신규 리소스(시드에 아직 없는 권한 키)도 통과한다.
        assertThat(permBean.has("NEW_RESOURCE", "READ")).isTrue();
        verify(rbacPermissionService, never()).hasPermission(anyString(), anyString(), anyString());
    }

    @Test
    void hasRejectsBlankResourceOrActionEvenForSuperAdmin() {
        authenticateAs("admin1", "ROLE_SUPER_ADMIN", "SUPER_ADMIN");

        assertThat(permBean.has(null, "READ")).isFalse();
        assertThat(permBean.has("CONTENT", " ")).isFalse();
    }

    @Test
    void isSuperAdminRequiresExactRoleString() {
        authenticateAs("user1", "ROLE_EDITOR", "EDITOR");
        assertThat(permBean.isSuperAdmin()).isFalse();

        // roleId가 SUPER_ADMIN이어도 역할 문자열이 다르면 최고 관리자가 아니다.
        authenticateAs("user2", "SUPER_ADMIN", "SUPER_ADMIN");
        assertThat(permBean.isSuperAdmin()).isFalse();

        authenticateAs("admin1", "ROLE_SUPER_ADMIN", "SUPER_ADMIN");
        assertThat(permBean.isSuperAdmin()).isTrue();
    }

    @Test
    void canAccessUserAllowsSelfAndSuperAdminOnly() {
        authenticateAs("user1", "ROLE_EDITOR", "EDITOR");
        assertThat(permBean.canAccessUser("user1")).isTrue();
        assertThat(permBean.canAccessUser("user2")).isFalse();
        assertThat(permBean.canAccessUser(null)).isFalse();
        assertThat(permBean.canAccessUser(" ")).isFalse();

        authenticateAs("admin1", "ROLE_SUPER_ADMIN", "SUPER_ADMIN");
        assertThat(permBean.canAccessUser("user2")).isTrue();
    }

    @Test
    void canAccessUserDeniesUnauthenticated() {
        assertThat(permBean.canAccessUser("user1")).isFalse();
    }

    @Test
    void hasAllowsGroupPermissionWhenRoleLacksIt() {
        authenticateAs("user1", "ROLE_VIEWER", "VIEWER");
        when(rbacPermissionService.hasPermission("VIEWER", "CONTENT", "UPDATE")).thenReturn(false);
        when(rbacPermissionService.hasGroupPermission("user1", "CONTENT", "UPDATE")).thenReturn(true);
        when(rbacPermissionService.hasGroupPermission("user1", "CONTENT", "DELETE")).thenReturn(false);

        assertThat(permBean.has("CONTENT", "UPDATE")).isTrue();
        assertThat(permBean.has("CONTENT", "DELETE")).isFalse();
    }
}
