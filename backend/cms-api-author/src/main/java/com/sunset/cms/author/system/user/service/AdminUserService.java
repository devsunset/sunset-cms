package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserGroupMembershipResponse;
import com.sunset.cms.author.system.user.dto.params.AdminUserInsertParams;
import com.sunset.cms.author.system.user.dto.request.AdminUserPatchRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserPreferenceRequest;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserPreferenceResponse;
import com.sunset.cms.author.system.user.dto.params.AdminUserUpdateParams;
import com.sunset.cms.author.system.user.dto.params.CmsUserParams;
import com.sunset.cms.author.system.user.dto.params.AdminUserListParams;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.author.auth.service.CompliantTemporaryPasswordGenerator;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.validation.StrongPassword;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 사용자 상세 조회·수정. 사용자 관리 권한(USER_ADMIN·UPDATE) 보유자는 전 필드,
 * 그 외에는 본인 프로필 필드만. 최고 관리자 계정 수정과 SUPER_ADMIN 역할 부여는
 * 최고 관리자만 할 수 있다(위임받은 관리자의 권한 상승 방지).
 */
@Service
/**
 * AdminUserService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AdminUserService {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String ACCOUNT_STATUS_ACTIVE = "ACTIVE";

    private static final OffsetDateTime DEFAULT_VALID_UNTIL =
            OffsetDateTime.of(9999, 12, 31, 0, 0, 0, 0, ZoneOffset.UTC);

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    /** 관리자 수정·목록에 허용되는 계정 상태(LOCKED는 시스템 부여 가능, 신규 생성 시에는 제외). */
    private static final Set<String> ALLOWED_ACCOUNT_STATUSES =
            Set.of(ACCOUNT_STATUS_ACTIVE, "DORMANT", "SUSPENDED", "WITHDRAWN", "LOCKED");

    private static final Set<String> ALLOWED_ACCOUNT_STATUSES_ON_CREATE =
            Set.of(ACCOUNT_STATUS_ACTIVE, "DORMANT", "SUSPENDED", "WITHDRAWN");

    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final AuthMapper authMapper;
    private final PasswordEncoder passwordEncoder;
    private final CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator;
    private final PasswordResetNotificationPort passwordResetNotificationPort;
    private final Validator validator;
    private final RbacPermissionService rbacPermissionService;
    private final AdminUserMembershipService membershipService;

    public AdminUserService(
            CmsUserAdminMapper cmsUserAdminMapper,
            AuthMapper authMapper,
            PasswordEncoder passwordEncoder,
            CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator,
            PasswordResetNotificationPort passwordResetNotificationPort,
            Validator validator,
            RbacPermissionService rbacPermissionService,
            AdminUserMembershipService membershipService) {
        this.cmsUserAdminMapper = cmsUserAdminMapper;
        this.authMapper = authMapper;
        this.passwordEncoder = passwordEncoder;
        this.compliantTemporaryPasswordGenerator = compliantTemporaryPasswordGenerator;
        this.passwordResetNotificationPort = passwordResetNotificationPort;
        this.validator = validator;
        this.rbacPermissionService = rbacPermissionService;
        this.membershipService = membershipService;
    }

    public AdminUserDetailResponse getByUserId(String userId) {
        AdminUserDetailResponse row = AdminUserDetailResponse.from(cmsUserAdminMapper.selectDetailByUserId(userId));
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        List<AdminUserGroupMembershipResponse> groups = AdminUserGroupMembershipResponse.fromList(cmsUserAdminMapper.selectGroupMembershipsByUserId(userId));
        return row.withGroups(groups);
    }

    /** 본인 개인 설정(관리자 스킨) 조회. 저장값이 없으면 다크가 기본이다. */
    public AdminUserPreferenceResponse getMyPreferences(UserPrincipal principal) {
        String skin = cmsUserAdminMapper.selectAdminSkinByUserId(principal.userId());
        return new AdminUserPreferenceResponse(skin == null || skin.isBlank() ? "dark" : skin);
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

    public List<AdminUserRoleOptionResponse> listRoleOptions() {
        return AdminUserRoleOptionResponse.fromList(cmsUserAdminMapper.selectAllRoles());
    }

    public List<AdminDepartmentOptionResponse> listDepartmentOptions() {
        return AdminDepartmentOptionResponse.fromList(cmsUserAdminMapper.selectEnabledDepartments());
    }

    public SearchResult<AdminUserListItemResponse> search(AdminUserListParams raw) {
        AdminUserListParams q =
                raw != null
                        ? raw
                        : new AdminUserListParams(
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

        CmsUserParams params = new CmsUserParams(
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

        return SearchResult.of(total, page, size, items == null ? List.of() : items);
    }

    @Transactional
    public AdminUserDetailResponse create(AdminUserCreateRequest req, UserPrincipal editor) {
        if (editor == null || editor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (!isSuperAdmin(editor) && "SUPER_ADMIN".equals(req.roleId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        String userId = validateCreateUserIdAndStatus(req);
        String emailNorm = validateCreateEmailForNewUser(req);
        validateCreateRoleAndPeriod(req);

        CreatePasswordPlan plan = resolveCreatePassword(req, userId, emailNorm);

        AdminUserInsertParams p = buildAdminUserInsertParams(req, editor, userId, emailNorm, plan);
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

    /** 사용자ID·계정 상태·중복 ID 검증 후 로그인 ID 반환 */
    private String validateCreateUserIdAndStatus(AdminUserCreateRequest req) {
        String userId = req.userId().trim();
        if (userId.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자ID는 비울 수 없습니다.");
        }
        String accountStatus = req.accountStatus().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ACCOUNT_STATUSES_ON_CREATE.contains(accountStatus)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 계정 상태입니다.");
        }
        if (cmsUserAdminMapper.countByUserId(userId) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 사용자ID입니다.");
        }
        return userId;
    }

    /** 신규 사용자 이메일 정규화·형식·중복 검증 */
    private String validateCreateEmailForNewUser(AdminUserCreateRequest req) {
        String normalized = CommonUtil.blankToNull(req.email());
        if (normalized == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일은 필수입니다.");
        }
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일 형식이 올바르지 않습니다.");
        }
        if (cmsUserAdminMapper.countByEmail(normalized) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 이메일입니다.");
        }
        return normalized;
    }

    private void validateCreateRoleAndPeriod(AdminUserCreateRequest req) {
        if (cmsUserAdminMapper.countRoleById(req.roleId()) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
        }
        OffsetDateTime validFrom = req.validFrom() != null ? req.validFrom() : OffsetDateTime.now();
        OffsetDateTime validUntil = req.validUntil() != null ? req.validUntil() : DEFAULT_VALID_UNTIL;
        if (validFrom.isAfter(validUntil)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "계정 유효 시작 시각이 종료 시각보다 늦을 수 없습니다.");
        }
        validateEnabledDepartment(req.departmentId());
    }

    private AdminUserInsertParams buildAdminUserInsertParams(
            AdminUserCreateRequest req,
            UserPrincipal editor,
            String userId,
            String emailNorm,
            CreatePasswordPlan plan) {
        String accountStatus = req.accountStatus().trim().toUpperCase(Locale.ROOT);
        OffsetDateTime validFrom = req.validFrom() != null ? req.validFrom() : OffsetDateTime.now();
        OffsetDateTime validUntil = req.validUntil() != null ? req.validUntil() : DEFAULT_VALID_UNTIL;
        String displayName = CommonUtil.blankToNull(req.username());
        if (displayName == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자명은 필수입니다.");
        }
        AdminUserInsertParams p = new AdminUserInsertParams(
                userId,
                plan.passwordHash(),
                emailNorm,
                accountStatus,
                req.roleId(),
                plan.mustChangePassword(),
                displayName,
                req.departmentId(),
                CommonUtil.blankToNull(req.phone()),
                validFrom,
                validUntil,
                editor.userId(),
                editor.userId());
        return p;
    }

    private CreatePasswordPlan resolveCreatePassword(
            AdminUserCreateRequest req, String loginUserId, String emailNorm) {
        if (emailNorm != null) {
            String plain = compliantTemporaryPasswordGenerator.generate();
            return new CreatePasswordPlan(passwordEncoder.encode(plain), true, plain);
        }
        String rawPw = req.password();
        if (rawPw == null || rawPw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일이 없으면 비밀번호를 입력해야 합니다.");
        }
        validateAssignedPassword(loginUserId, rawPw);
        return new CreatePasswordPlan(passwordEncoder.encode(rawPw), false, null);
    }

    private void validateAssignedPassword(String loginUserId, String password) {
        Set<ConstraintViolation<AssignedPasswordProbe>> violations =
                validator.validate(new AssignedPasswordProbe(password));
        if (!violations.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, violations.iterator().next().getMessage());
        }
        if (loginUserId.length() >= 2) {
            String u = loginUserId.toLowerCase(Locale.ROOT);
            String p = password.toLowerCase(Locale.ROOT);
            if (p.contains(u) || u.contains(p)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "비밀번호에 아이디를 포함할 수 없습니다.");
            }
        }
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

        AdminUserUpdateParams p = buildPatchParams(targetUserId, req, editor, existing, canManageUsers);
        applyPatchUpdateIfNeeded(p);

        String resultUserId = resolveUserIdAfterUpdate(targetUserId, p);
        if (becameActive) {
            authMapper.resetFailedLoginCount(resultUserId);
        }
        if (canManageUsers && (req.groupIds() != null || req.defaultGroupId() != null)) {
            // 그룹 변경은 관리자 권한에서만 허용
            membershipService.applyMemberships(resultUserId, req.groupIds(), req.defaultGroupId());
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

    private AdminUserUpdateParams buildPatchParams(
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
            if (!EMAIL_PATTERN.matcher(email).matches()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일 형식이 올바르지 않습니다.");
            }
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
            validateEnabledDepartment(departmentId);
        }
        return new AdminUserUpdateParams(
                targetUserId, editor.userId(), userId, emailTouched, email, accountStatus, roleId,
                usernameTouched, username, departmentIdTouched, departmentId, phoneTouched, phone,
                validFrom, validUntil);
    }

    private void applyPatchUpdateIfNeeded(AdminUserUpdateParams p) {
        if (!hasAnyUpdate(p)) {
            return;
        }
        int n = cmsUserAdminMapper.updateUserSelective(p);
        if (n == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private static String resolveUserIdAfterUpdate(String targetUserId, AdminUserUpdateParams p) {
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

    private static boolean hasAnyUpdate(AdminUserUpdateParams p) {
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

    private void validateEnabledDepartment(Long departmentId) {
        if (departmentId == null) {
            return;
        }
        if (departmentId <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 부서입니다.");
        }
        if (cmsUserAdminMapper.countEnabledDepartmentById(departmentId) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성화된 부서만 지정할 수 있습니다.");
        }
    }

    public void validateTenantGroupSelection(List<Long> rawGroupIds, Long rawDefaultGroupId) {
        membershipService.validateTenantGroupSelection(rawGroupIds, rawDefaultGroupId);
    }

    private record CreatePasswordPlan(String passwordHash, boolean mustChangePassword, String plainTemporaryForEmail) {}

    private static final class AssignedPasswordProbe {
        @StrongPassword
        private final String password;

        private AssignedPasswordProbe(String password) {
            this.password = password;
        }
    }
}
