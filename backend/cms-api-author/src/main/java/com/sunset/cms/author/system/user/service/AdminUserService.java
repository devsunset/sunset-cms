package com.sunset.cms.author.system.user.service;

import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.AdminUserGroupMembershipDto;
import com.sunset.cms.author.system.user.dto.params.AdminUserInsertParams;
import com.sunset.cms.author.system.user.dto.request.AdminUserPatchRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.params.AdminUserUpdateParams;
import com.sunset.cms.author.system.user.dto.params.CmsUserParams;
import com.sunset.cms.author.system.user.dto.query.AdminUserListQuery;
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

    public AdminUserService(
            CmsUserAdminMapper cmsUserAdminMapper,
            AuthMapper authMapper,
            PasswordEncoder passwordEncoder,
            CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator,
            PasswordResetNotificationPort passwordResetNotificationPort,
            Validator validator,
            RbacPermissionService rbacPermissionService) {
        this.cmsUserAdminMapper = cmsUserAdminMapper;
        this.authMapper = authMapper;
        this.passwordEncoder = passwordEncoder;
        this.compliantTemporaryPasswordGenerator = compliantTemporaryPasswordGenerator;
        this.passwordResetNotificationPort = passwordResetNotificationPort;
        this.validator = validator;
        this.rbacPermissionService = rbacPermissionService;
    }

    public AdminUserDetailResponse getByUserId(String userId) {
        AdminUserDetailResponse row = cmsUserAdminMapper.selectDetailByUserId(userId);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        List<AdminUserGroupMembershipDto> groups = cmsUserAdminMapper.selectGroupMembershipsByUserId(userId);
        row.setGroups(groups);
        return row;
    }

    public List<AdminUserRoleOptionResponse> listRoleOptions() {
        return cmsUserAdminMapper.selectAllRoles();
    }

    public List<AdminDepartmentOptionResponse> listDepartmentOptions() {
        return cmsUserAdminMapper.selectEnabledDepartments();
    }

    public SearchResult<AdminUserListItemResponse> search(AdminUserListQuery raw) {
        AdminUserListQuery q =
                raw != null
                        ? raw
                        : new AdminUserListQuery(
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

        CmsUserParams params = new CmsUserParams();
        params.setUserIdExact(CommonUtil.blankToNull(q.userIdExact()));
        params.setUserIdContains(CommonUtil.blankToNull(q.userId()));
        params.setEmailContains(CommonUtil.blankToNull(q.email()));
        params.setAccountStatus(CommonUtil.blankToNull(q.accountStatus()));
        params.setRoleNameContains(CommonUtil.blankToNull(q.roleName()));
        params.setUsernameContains(CommonUtil.blankToNull(q.username()));
        params.setDepartmentId(q.departmentId());
        params.setPhoneContains(CommonUtil.blankToNull(q.phone()));
        params.setCreatedFrom(q.createdFrom());
        params.setCreatedTo(q.createdTo());
        params.setLastLoginFrom(q.lastLoginFrom());
        params.setLastLoginTo(q.lastLoginTo());
        params.setValidPeriodFrom(q.validPeriodFrom());
        params.setValidPeriodTo(q.validPeriodTo());
        params.setSortBy(CommonUtil.blankToNull(q.sortBy()));
        params.setSortDir(CommonUtil.blankToNull(q.sortDir()));
        params.setOffset(offset);
        params.setLimit(size);

        List<AdminUserListItemResponse> items = cmsUserAdminMapper.selectList(params);
        long total = cmsUserAdminMapper.countByFilter(params);
        CommonUtil.applyDescendingListNoBoxed(items, total, offset, AdminUserListItemResponse::setListNo);

        return SearchResult.of(total, page, size, items == null ? List.of() : items);
    }

    @Transactional
    public AdminUserDetailResponse create(AdminUserCreateRequest req, UserPrincipal editor) {
        if (editor == null || editor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (!isSuperAdmin(editor) && "SUPER_ADMIN".equals(req.getRoleId())) {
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
                    p.getUsername(),
                    emailNorm,
                    plan.plainTemporaryForEmail());
        }
        applyMemberships(userId, req.getGroupIds(), req.getDefaultGroupId());
        return getByUserId(userId);
    }

    /** 사용자ID·계정 상태·중복 ID 검증 후 로그인 ID 반환 */
    private String validateCreateUserIdAndStatus(AdminUserCreateRequest req) {
        String userId = req.getUserId().trim();
        if (userId.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자ID는 비울 수 없습니다.");
        }
        String accountStatus = req.getAccountStatus().trim().toUpperCase(Locale.ROOT);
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
        String normalized = CommonUtil.blankToNull(req.getEmail());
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
        if (cmsUserAdminMapper.countRoleById(req.getRoleId()) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
        }
        OffsetDateTime validFrom = req.getValidFrom() != null ? req.getValidFrom() : OffsetDateTime.now();
        OffsetDateTime validUntil = req.getValidUntil() != null ? req.getValidUntil() : DEFAULT_VALID_UNTIL;
        if (validFrom.isAfter(validUntil)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "계정 유효 시작 시각이 종료 시각보다 늦을 수 없습니다.");
        }
        validateEnabledDepartment(req.getDepartmentId());
    }

    private AdminUserInsertParams buildAdminUserInsertParams(
            AdminUserCreateRequest req,
            UserPrincipal editor,
            String userId,
            String emailNorm,
            CreatePasswordPlan plan) {
        String accountStatus = req.getAccountStatus().trim().toUpperCase(Locale.ROOT);
        OffsetDateTime validFrom = req.getValidFrom() != null ? req.getValidFrom() : OffsetDateTime.now();
        OffsetDateTime validUntil = req.getValidUntil() != null ? req.getValidUntil() : DEFAULT_VALID_UNTIL;
        String displayName = CommonUtil.blankToNull(req.getUsername());
        if (displayName == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자명은 필수입니다.");
        }
        AdminUserInsertParams p = new AdminUserInsertParams();
        p.setUserId(userId);
        p.setPassword(plan.passwordHash());
        p.setMustChangePassword(plan.mustChangePassword());
        p.setEmail(emailNorm);
        p.setAccountStatus(accountStatus);
        p.setRoleId(req.getRoleId());
        p.setUsername(displayName);
        p.setDepartmentId(req.getDepartmentId());
        p.setPhone(CommonUtil.blankToNull(req.getPhone()));
        p.setValidFrom(validFrom);
        p.setValidUntil(validUntil);
        p.setCreatedBy(editor.userId());
        p.setUpdatedBy(editor.userId());
        return p;
    }

    private CreatePasswordPlan resolveCreatePassword(
            AdminUserCreateRequest req, String loginUserId, String emailNorm) {
        if (emailNorm != null) {
            String plain = compliantTemporaryPasswordGenerator.generate();
            return new CreatePasswordPlan(passwordEncoder.encode(plain), true, plain);
        }
        String rawPw = req.getPassword();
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
                && (("SUPER_ADMIN".equals(existing.getRoleId())
                                && !targetUserId.equals(editor.userId()))
                        || "SUPER_ADMIN".equals(req.getRoleId()))) {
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
        if (canManageUsers && (req.getGroupIds() != null || req.getDefaultGroupId() != null)) {
            // 그룹 변경은 관리자 권한에서만 허용
            applyMemberships(resultUserId, req.getGroupIds(), req.getDefaultGroupId());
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
        if (req.getAccountStatus() == null) {
            return false;
        }
        String next = req.getAccountStatus().trim().toUpperCase(Locale.ROOT);
        return ACCOUNT_STATUS_ACTIVE.equals(next)
                && !Objects.equals(ACCOUNT_STATUS_ACTIVE, existing.getAccountStatus());
    }

    private AdminUserUpdateParams buildPatchParams(
            String targetUserId,
            AdminUserPatchRequest req,
            UserPrincipal editor,
            AdminUserDetailResponse existing,
            boolean canManageUsers) {
        AdminUserUpdateParams p = new AdminUserUpdateParams();
        p.setLoginId(targetUserId);
        p.setUpdatedBy(editor.userId());

        if (canManageUsers) {
            // 사용자 관리 권한 보유자는 계정/역할/상태/유효기간까지 수정 가능
            applyManagerPatch(req, existing, p);
        } else {
            // 일반 사용자는 본인 프로필 필드만 수정 가능
            applySelfPatch(req, p);
        }
        if (Boolean.TRUE.equals(p.getDepartmentIdTouched())) {
            validateEnabledDepartment(p.getDepartmentId());
        }
        return p;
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
        return p != null && p.getUserId() != null ? p.getUserId() : targetUserId;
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

    private void applySelfPatch(AdminUserPatchRequest req, AdminUserUpdateParams p) {
        if (req.getUsername() != null) {
            p.setUsernameTouched(true);
            String name = CommonUtil.blankToNull(req.getUsername());
            if (name == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자명은 비울 수 없습니다.");
            }
            p.setUsername(name);
        }
        if (req.getDepartmentId() != null) {
            p.setDepartmentIdTouched(true);
            p.setDepartmentId(req.getDepartmentId());
        }
        if (req.getPhone() != null) {
            p.setPhoneTouched(true);
            p.setPhone(CommonUtil.blankToNull(req.getPhone()));
        }
        if (req.getEmail() != null) {
            p.setEmailTouched(true);
            String em = CommonUtil.blankToNull(req.getEmail());
            if (em == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일은 비울 수 없습니다.");
            }
            if (!EMAIL_PATTERN.matcher(em).matches()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일 형식이 올바르지 않습니다.");
            }
            p.setEmail(em);
        }
    }

    private void applyManagerPatch(AdminUserPatchRequest req, AdminUserDetailResponse existing, AdminUserUpdateParams p) {
        applySelfPatch(req, p);
        if (req.getUserId() != null) {
            String u = req.getUserId().trim();
            if (u.isEmpty()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "사용자ID는 비울 수 없습니다.");
            }
            if (!u.equals(existing.getUserId()) && cmsUserAdminMapper.countUserIdExceptId(u, existing.getUserId()) > 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 사용자ID입니다.");
            }
            p.setUserId(u);
        }
        if (req.getAccountStatus() != null) {
            p.setAccountStatus(normalizeAccountStatus(req.getAccountStatus()));
        }
        if (req.getRoleId() != null) {
            if (cmsUserAdminMapper.countRoleById(req.getRoleId()) == 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
            }
            p.setRoleId(req.getRoleId());
        }
        if (req.getValidFrom() != null) {
            p.setValidFrom(req.getValidFrom());
        }
        if (req.getValidUntil() != null) {
            p.setValidUntil(req.getValidUntil());
        }
    }

    private static boolean hasAnyUpdate(AdminUserUpdateParams p) {
        return p.getUserId() != null
                || Boolean.TRUE.equals(p.getEmailTouched())
                || p.getAccountStatus() != null
                || p.getRoleId() != null
                || Boolean.TRUE.equals(p.getUsernameTouched())
                || Boolean.TRUE.equals(p.getDepartmentIdTouched())
                || Boolean.TRUE.equals(p.getPhoneTouched())
                || p.getValidFrom() != null
                || p.getValidUntil() != null;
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

    private void applyMemberships(String userId, List<Long> rawGroupIds, Long rawDefaultGroupId) {
        if (userId == null || userId.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 사용자입니다.");
        }
        List<Long> groupIds = normalizeGroupIds(rawGroupIds);
        Long defaultGroupId = resolveDefaultGroupId(groupIds, rawDefaultGroupId);
        // 비활성 그룹 매핑 방지(권한 누수/조회 누락 방지)
        validateEnabledGroups(groupIds);

        // 단순성을 위해 전량 삭제 후 재삽입(그룹 수가 작고 트랜잭션 내 처리)
        cmsUserAdminMapper.deleteUserGroups(userId);
        for (Long groupId : groupIds) {
            boolean isDefault = defaultGroupId != null && defaultGroupId.equals(groupId);
            cmsUserAdminMapper.insertUserGroup(userId, groupId, isDefault);
        }
        cmsUserAdminMapper.updateUserGroupId(userId, defaultGroupId);
        // 소속이 바뀌면 그룹 추가 권한 판정도 즉시 바뀌어야 한다.
        rbacPermissionService.evictGroupPermissionCacheForUser(userId);
    }

    private static List<Long> normalizeGroupIds(List<Long> rawGroupIds) {
        if (rawGroupIds == null || rawGroupIds.isEmpty()) {
            return List.of();
        }
        Set<Long> unique = new LinkedHashSet<>();
        for (Long groupId : rawGroupIds) {
            if (groupId == null || groupId <= 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupId가 포함되어 있습니다.");
            }
            unique.add(groupId);
        }
        return List.copyOf(unique);
    }

    private static Long resolveDefaultGroupId(List<Long> groupIds, Long rawDefaultGroupId) {
        if (groupIds.isEmpty()) {
            if (rawDefaultGroupId != null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "groupIds가 없으면 defaultGroupId를 지정할 수 없습니다.");
            }
            return null;
        }
        if (rawDefaultGroupId == null) {
            return groupIds.get(0);
        }
        if (!groupIds.contains(rawDefaultGroupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "defaultGroupId는 groupIds에 포함되어야 합니다.");
        }
        return rawDefaultGroupId;
    }

    private void validateEnabledGroups(List<Long> groupIds) {
        if (groupIds.isEmpty()) {
            return;
        }
        long enabledCount = cmsUserAdminMapper.countEnabledGroupsByIds(groupIds);
        if (enabledCount != groupIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성화된 그룹만 매핑할 수 있습니다.");
        }
    }

    /**
     * 비로그인 계정 신청 등에서 사용자 행이 없을 때 테넌트 그룹 선택만 검증한다.
     * ({@link #applyMemberships}와 동일 규칙)
     */
    public void validateTenantGroupSelection(List<Long> rawGroupIds, Long rawDefaultGroupId) {
        List<Long> groupIds = normalizeGroupIds(rawGroupIds == null ? List.of() : rawGroupIds);
        resolveDefaultGroupId(groupIds, rawDefaultGroupId);
        validateEnabledGroups(groupIds);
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
