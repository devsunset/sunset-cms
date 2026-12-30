package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.user.dto.request.AdminUserPreferenceRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserPreferenceResponse;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 본인 개인 설정(관리자 스킨) 전용 서비스.
 *
 * <p>인증 사용자 본인 계정에만 적용되며, 저장값이 없으면 라이트 스킨이 기본이다.
 * 재로그인·다른 브라우저에서도 같은 스킨이 유지되도록 계정에 저장한다.
 */
@Service
@RequiredArgsConstructor
public class AdminUserPreferenceService {

    private final CmsUserAdminMapper cmsUserAdminMapper;

    /** 본인 개인 설정(관리자 스킨) 조회. 저장값이 없으면 라이트가 기본이다. */
    public AdminUserPreferenceResponse getMyPreferences(UserPrincipal principal) {
        String skin = cmsUserAdminMapper.selectAdminSkinByUserId(principal.userId());
        return new AdminUserPreferenceResponse(skin == null || skin.isBlank() ? "light" : skin);
    }

    /** 본인 개인 설정(관리자 스킨) 저장. 본인 계정에만 적용된다. */
    @Transactional
    public AdminUserPreferenceResponse updateMyPreferences(
            AdminUserPreferenceRequest req, UserPrincipal principal) {
        int updated = cmsUserAdminMapper.updateAdminSkin(principal.userId(), req.skin());
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return new AdminUserPreferenceResponse(req.skin());
    }
}
