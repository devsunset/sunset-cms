package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.user.dto.request.AdminUserUpdateInternalRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 사용자 삭제(탈퇴 처리) 전용 서비스.
 *
 * <p>작성 이력 등 참조 데이터를 깨지 않도록 행을 지우지 않고 계정 상태를
 * WITHDRAWN으로 바꾸고 유효 종료를 현재 시각으로 당긴다. 본인 계정, 이미
 * 탈퇴한 계정, 마지막 활성 최고 관리자는 삭제할 수 없다.
 */
@Service
@RequiredArgsConstructor
public class AdminUserDeleteService {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String ACCOUNT_STATUS_ACTIVE = "ACTIVE";

    private final CmsUserAdminMapper cmsUserAdminMapper;

    @Transactional
    public void delete(String targetUserId, UserPrincipal editor) {
        if (editor == null || editor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (targetUserId != null && targetUserId.equals(editor.userId())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "본인 계정은 삭제할 수 없습니다.");
        }
        AdminUserDetailResponse existing =
                AdminUserDetailResponse.from(cmsUserAdminMapper.selectDetailByUserId(targetUserId));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if ("WITHDRAWN".equals(existing.accountStatus())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 탈퇴 처리된 사용자입니다.");
        }
        if ("SUPER_ADMIN".equals(existing.roleId())) {
            if (!ROLE_SUPER_ADMIN.equals(editor.role())) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED);
            }
            if (ACCOUNT_STATUS_ACTIVE.equals(existing.accountStatus())
                    && cmsUserAdminMapper.countActiveSuperAdmins() <= 1) {
                throw new BusinessException(
                        ErrorCode.INVALID_INPUT, "마지막 활성 최고 관리자 계정은 삭제할 수 없습니다.");
            }
        }
        AdminUserUpdateInternalRequest p = new AdminUserUpdateInternalRequest(
                targetUserId, editor.userId(), null, null, null, "WITHDRAWN", null,
                null, null, null, null, null, null, null, OffsetDateTime.now());
        if (cmsUserAdminMapper.updateUserSelective(p) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }
}
