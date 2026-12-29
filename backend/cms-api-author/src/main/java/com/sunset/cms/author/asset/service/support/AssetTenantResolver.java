package com.sunset.cms.author.asset.service.support;

import com.sunset.cms.author.asset.mapper.RepositoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.common.util.AuthUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * 자산 API의 저장소 그룹(테넌트) 범위를 인증·요청 파라미터로부터 결정한다.
 */
@Component
@RequiredArgsConstructor
/**
 * AssetTenantResolver 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AssetTenantResolver {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private final RepositoryMapper repositoryMapper;

    public AssetTenantContext resolveTenant(String groupCodeParam, Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        boolean isSuperAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        String requested = groupCodeParam == null ? null : groupCodeParam.trim();

        if (isSuperAdmin) {
            return resolveSuperAdminTenant(requested);
        }
        String userId = principal.userId();
        if (userId == null || userId.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효한 사용자 정보가 없습니다.");
        }
        return resolveUserTenant(userId, requested);
    }

    private AssetTenantContext resolveSuperAdminTenant(String requested) {
        if (requested == null || requested.isEmpty()) {
            return new AssetTenantContext(true, null);
        }
        String enabled = repositoryMapper.selectEnabledRepositoryByCode(requested);
        if (enabled == null || enabled.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
        }
        return new AssetTenantContext(true, enabled);
    }

    private AssetTenantContext resolveUserTenant(String userId, String requested) {
        if (requested == null || requested.isEmpty()) {
            String userGroupCode = repositoryMapper.selectRepositoryByUserId(userId);
            if (userGroupCode == null || userGroupCode.isBlank()) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
            }
            return new AssetTenantContext(false, userGroupCode);
        }
        String enabled = repositoryMapper.selectEnabledRepositoryByCode(requested);
        if (enabled == null || enabled.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
        }
        if (!repositoryMapper.existsEnabledMembershipForUserAndRepository(userId, enabled)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "해당 그룹에 대한 접근 권한이 없습니다.");
        }
        return new AssetTenantContext(false, enabled);
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
