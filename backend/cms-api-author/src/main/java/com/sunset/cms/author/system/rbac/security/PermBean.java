package com.sunset.cms.author.system.rbac.security;

import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.infra.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * {@code @PreAuthorize("@perm...")} 판정 빈.
 *
 * <p>최고 관리자({@code ROLE_SUPER_ADMIN})는 {@link #has}에서도 DB 권한 테이블을 거치지 않고 통과한다.
 * 근거와 운영 규칙은 {@code docs/operations/rbac-super-admin.md} 참조. 요약: 시드는 SUPER_ADMIN에
 * 전 리소스 전 액션을 부여하는 것이 설계 의도이고, RBAC 관리 API 자체가 {@code has()}로 보호되어
 * 매트릭스 동기화가 권한 행을 지우면 권한 관리 자체가 영구 잠기는 사고가 가능하며,
 * {@link #isSuperAdmin()}·{@link #canAccessUser(String)}는 이미 우회하므로 {@code has()}만 DB를 거치는 것은
 * 일관성이 없었다. 최고 관리자 제한은 역할 부여 자체를 통제하는 것으로 한다.</p>
 */
@Component("perm")
@RequiredArgsConstructor
public class PermBean {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private final RbacPermissionService rbacPermissionService;

    public boolean has(String resourceCode, String action) {
        if (resourceCode == null || resourceCode.isBlank() || action == null || action.isBlank()) {
            return false;
        }
        UserPrincipal principal = currentPrincipal();
        if (principal == null) {
            return false;
        }
        if (isSuperAdmin(principal)) {
            return true;
        }
        // 역할 권한에 더해 소속 그룹(사용 중인 그룹)의 추가 권한도 허용한다.
        return rbacPermissionService.hasPermission(principal.roleId(), resourceCode, action)
                || rbacPermissionService.hasGroupPermission(principal.userId(), resourceCode, action);
    }

    /**
     * 본인({@code targetUserId})이거나 최고 관리자(ROLE_SUPER_ADMIN)인 경우에만 다른 사용자 행에 접근 가능.
     */
    public boolean canAccessUser(String targetUserId) {
        if (targetUserId == null || targetUserId.isBlank()) {
            return false;
        }
        UserPrincipal principal = currentPrincipal();
        if (principal == null || principal.userId() == null) {
            return false;
        }
        if (principal.userId().equals(targetUserId)) {
            return true;
        }
        return isSuperAdmin(principal);
    }

    /** Spring Security 권한 문자열이 {@code ROLE_SUPER_ADMIN} 인지. */
    public boolean isSuperAdmin() {
        UserPrincipal p = currentPrincipal();
        return p != null && isSuperAdmin(p);
    }

    private boolean isSuperAdmin(UserPrincipal principal) {
        return ROLE_SUPER_ADMIN.equals(principal.role());
    }

    private UserPrincipal currentPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        if (!(auth.getPrincipal() instanceof UserPrincipal principal)) {
            return null;
        }
        return principal;
    }
}
