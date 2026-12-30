package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserGroupMembershipResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserInsertInternalRequest;
import com.sunset.cms.author.system.user.dto.request.AdminUserPatchRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserUpdateInternalRequest;
import com.sunset.cms.author.system.user.dto.request.CmsUserInternalRequest;
import com.sunset.cms.author.system.user.dto.request.AdminUserListInternalRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.author.auth.service.AuthService;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.system.user.service.support.AdminUserCreateSupport;

/**
 * 사용자 상세 조회·수정. 사용자 관리 권한(USER_ADMIN·UPDATE) 보유자는 전 필드,
 * 그 외에는 본인 프로필 필드만. 최고 관리자 계정 수정과 SUPER_ADMIN 역할 부여는
 * 최고 관리자만 할 수 있다(위임받은 관리자의 권한 상승 방지).
 */
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String ACCOUNT_STATUS_ACTIVE = "ACTIVE";

    /** 관리자 수정·목록에 허용되는 계정 상태(LOCKED는 시스템 부여 가능, 신규 생성 시에는 제외). */
    private static final Set<String> ALLOWED_ACCOUNT_STATUSES =
            Set.of(ACCOUNT_STATUS_ACTIVE, "DORMANT", "SUSPENDED", "WITHDRAWN", "LOCKED");

    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final AuthMapper authMapper;
    private final PasswordResetNotificationPort passwordResetNotificationPort;
    private final RbacPermissionService rbacPermissionService;
    private final AdminUserMembershipService membershipService;
    private final AdminUserCreateSupport createSupport;
    private final AuthService authService;

    public AdminUserDetailResponse getByUserId(String userId) {
        AdminUserDetailResponse row = AdminUserDetailResponse.from(cmsUserAdminMapper.selectDetailByUserId(userId));
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        List<AdminUserGroupMembershipResponse> groups = AdminUserGroupMembershipResponse.fromList(cmsUserAdminMapper.selectGroupMembershipsByUserId(userId));
        return row.withGroups(groups);
    }

    public List<AdminUserRoleOptionResponse> listRoleOptions() {
        return AdminUserRoleOptionResponse.fromList(cmsUserAdminMapper.selectAllRoles());
    }

    public List<AdminDepartmentOptionResponse> listDepartmentOptions() {
        return AdminDepartmentOptionResponse.fromList(cmsUserAdminMapper.selectEnabledDepartments());
    }

    public SearchResultResponse<AdminUserListItemResponse> search(AdminUserListInternalRequest raw) {
        AdminUserListInternalRequest q =
                raw != null
                        ? raw
                        : new AdminUserListInternalRequest(
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                0,
                                20);
        int page = CommonUtil.normalizePage(q.page());
        int size = CommonUtil.normalizePageSize(q.size(), 100, 20);
        int offset = page * size;

        CmsUserInternalRequest params = new CmsUserInternalRequest(
                CommonUtil.blankToNull(q.userIdExact()),
                CommonUtil.blankToNull(q.userId()),
                CommonUtil.blankToNull(q.email()),
                CommonUtil.blankToNull(q.accountStatus()),
                CommonUtil.blankToNull(q.roleName()),
                CommonUtil.blankToNull(q.username()),
                q.departmentId(),
                CommonUtil.blankToNull(q.phone()),
                q.createdFrom(),
                q.createdTo(),
                q.lastLoginFrom(),
                q.lastLoginTo(),
                q.validPeriodFrom(),
                q.validPeriodTo(),
                CommonUtil.blankToNull(q.sortBy()),
                CommonUtil.blankToNull(q.sortDir()),
                offset,
                size);
        List<AdminUserListItemResponse> items = AdminUserListItemResponse.fromList(cmsUserAdminMapper.selectList(params));
        long total = cmsUserAdminMapper.countByFilter(params);
        items = CommonUtil.withDescendingListNo(items, total, offset, AdminUserListItemResponse::withListNo);

        return SearchResultResponse.of(total, page, size, items == null ? List.of() : items);
    }

    @Transactional
    public AdminUserDetailResponse create(AdminUserCreateRequest req, UserPrincipal editor) {
        if (editor == null || editor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (!isSuperAdmin(editor) && "SUPER_ADMIN".equals(req.roleId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        String userId = createSupport.validateCreateUserIdAndStatus(req);
        String emailNorm = createSupport.validateCreateEmailForNewUser(req);
        createSupport.validateCreateRoleAndPeriod(req);

        AdminUserCreateSupport.CreatePasswordPlan plan = createSupport.resolveCreatePassword(req, userId, emailNorm);

        AdminUserInsertInternalRequest p = createSupport.buildAdminUserInsertParams(req, editor, userId, emailNorm, plan);
        int n = cmsUserAdminMapper.insertUser(p);
        if (n == 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "사용자 등록에 실패했습니다.");
        }
        if (plan.plainTemporaryForEmail() != null) {
            passwordResetNotificationPort.notifyTemporaryPasswordIssued(
                    editor.userId(),
                    editor.displayName(),
                    userId,
                    p.username(),
                    emailNorm,
                    plan.plainTemporaryForEmail());
        }
        membershipService.applyMemberships(userId, req.groupIds(), req.defaultGroupId());
        return getByUserId(userId);
    }

    @Transactional
    public AdminUserDetailResponse patch(String targetUserId, AdminUserPatchRequest req, UserPrincipal editor) {
        requireEditor(editor);
        AdminUserDetailResponse existing = getByUserId(targetUserId);
        boolean superAdmin = isSuperAdmin(editor);
        if (!superAdmin
                && (("SUPER_ADMIN".equals(existing.roleId())
                                && !targetUserId.equals(editor.userId()))
                        || "SUPER_ADMIN".equals(req.roleId()))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        boolean canManageUsers = superAdmin || hasUserAdminUpdate(editor);
        boolean becameActive = becameActiveByPatch(canManageUsers, req, existing);

        AdminUserUpdateInternalRequest p = buildPatchParams(targetUserId, req, editor, existing, canManageUsers);
        applyPatchUpdateIfNeeded(p);

        String resultUserId = resolveUserIdAfterUpdate(targetUserId, p);
        if (becameActive) {
            authMapper.resetFailedLoginCount(resultUserId);
        }
        boolean groupChanged = canManageUsers && (req.groupIds() != null || req.defaultGroupId() != null);
        if (groupChanged) {
            // 그룹 변경은 관리자 권한에서만 허용
            membershipService.applyMemberships(resultUserId, req.groupIds(), req.defaultGroupId());
        }
        // 역할·상태·아이디·유효기간·그룹이 바뀌면 기존 세션의 권한 스냅샷이 낡으므로 전부 끊는다.
        if (groupChanged || p.roleId() != null || p.accountStatus() != null || p.userId() != null
                || p.validFrom() != null || p.validUntil() != null) {
            authService.invalidateAllSessionsByUsername(targetUserId);
            if (!resultUserId.equals(targetUserId)) {
                authService.invalidateAllSessionsByUsername(resultUserId);
            }
        }
        return getByUserId(resultUserId);
    }

    private static void requireEditor(UserPrincipal editor) {
        if (editor == null || editor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
    }

    private static boolean isSuperAdmin(UserPrincipal editor) {
        return editor != null && ROLE_SUPER_ADMIN.equals(editor.role());
    }

    /** 역할 권한 또는 소속 그룹 추가 권한으로 USER_ADMIN·UPDATE를 보유했는지. */
    private boolean hasUserAdminUpdate(UserPrincipal editor) {
        return rbacPermissionService.hasPermission(editor.roleId(), "USER_ADMIN", "UPDATE")
                || rbacPermissionService.hasGroupPermission(editor.userId(), "USER_ADMIN", "UPDATE");
    }

    private static boolean becameActiveByPatch(
            boolean superAdmin, AdminUserPatchRequest req, AdminUserDetailResponse existing) {
        if (!superAdmin || req == null || existing == null) {
            return false;
        }
        if (req.accountStatus() == null) {
            return false;
        }
        String next = req.accountStatus().trim().toUpperCase(Locale.ROOT);
        return ACCOUNT_STATUS_ACTIVE.equals(next)
                && !Objects.equals(ACCOUNT_STATUS_ACTIVE, existing.accountStatus());
    }

    private AdminUserUpdateInternalRequest buildPatchParams(
            String targetUserId,
            AdminUserPatchRequest req,
            UserPrincipal editor,
            AdminUserDetailResponse existing,
            boolean canManageUsers) {
        // 본인 프로필 필드(누구나 수정 가능)
        Boolean usernameTouched = null;
        String username = null;
        if (req.username() != null) {
            usernameTouched = true;
            username = CommonUtil.blankToNull(req.username());
            if (username == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자명은 비울 수 없습니다.");
            }
        }
        Boolean departmentIdTouched = null;
        Long departmentId = null;
        if (req.departmentId() != null) {
            departmentIdTouched = true;
            departmentId = req.departmentId();
        }
        Boolean phoneTouched = null;
        String phone = null;
        if (req.phone() != null) {
            phoneTouched = true;
            phone = CommonUtil.blankToNull(req.phone());
        }
        Boolean emailTouched = null;
        String email = null;
        if (req.email() != null) {
            emailTouched = true;
            email = CommonUtil.blankToNull(req.email());
            if (email == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일은 비울 수 없습니다.");
            }
            createSupport.validateEmailFormat(email);
        }
        // 사용자 관리 권한 보유자는 계정/역할/상태/유효기간까지 수정 가능
        String userId = null;
        String accountStatus = null;
        String roleId = null;
        OffsetDateTime validFrom = null;
        OffsetDateTime validUntil = null;
        if (canManageUsers) {
            if (req.userId() != null) {
                String u = req.userId().trim();
                if (u.isEmpty()) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자ID는 비울 수 없습니다.");
                }
                if (!u.equals(existing.userId()) && cmsUserAdminMapper.countUserIdExceptId(u, existing.userId()) > 0) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 사용자ID입니다.");
                }
                userId = u;
            }
            if (req.accountStatus() != null) {
                accountStatus = normalizeAccountStatus(req.accountStatus());
            }
            if (req.roleId() != null) {
                if (cmsUserAdminMapper.countRoleById(req.roleId()) == 0) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
                }
                roleId = req.roleId();
            }
            validFrom = req.validFrom();
            validUntil = req.validUntil();
        }
        if (Boolean.TRUE.equals(departmentIdTouched)) {
            createSupport.validateEnabledDepartment(departmentId);
        }
        return new AdminUserUpdateInternalRequest(
                targetUserId, editor.userId(), userId, emailTouched, email, accountStatus, roleId,
                usernameTouched, username, departmentIdTouched, departmentId, phoneTouched, phone,
                validFrom, validUntil);
    }

    private void applyPatchUpdateIfNeeded(AdminUserUpdateInternalRequest p) {
        if (!hasAnyUpdate(p)) {
            return;
        }
        int n = cmsUserAdminMapper.updateUserSelective(p);
        if (n == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private static String resolveUserIdAfterUpdate(String targetUserId, AdminUserUpdateInternalRequest p) {
        return p != null && p.userId() != null ? p.userId() : targetUserId;
    }

    private static String normalizeAccountStatus(String raw) {
        String s = raw.trim().toUpperCase(Locale.ROOT);
        if (s.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "계정 상태가 비었습니다.");
        }
        if (!ALLOWED_ACCOUNT_STATUSES.contains(s)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 계정 상태입니다.");
        }
        return s;
    }

    private static boolean hasAnyUpdate(AdminUserUpdateInternalRequest p) {
        return p.userId() != null
                || Boolean.TRUE.equals(p.emailTouched())
                || p.accountStatus() != null
                || p.roleId() != null
                || Boolean.TRUE.equals(p.usernameTouched())
                || Boolean.TRUE.equals(p.departmentIdTouched())
                || Boolean.TRUE.equals(p.phoneTouched())
                || p.validFrom() != null
                || p.validUntil() != null;
    }

    public void validateTenantGroupSelection(List<Long> rawGroupIds, Long rawDefaultGroupId) {
        membershipService.validateTenantGroupSelection(rawGroupIds, rawDefaultGroupId);
    }
}
