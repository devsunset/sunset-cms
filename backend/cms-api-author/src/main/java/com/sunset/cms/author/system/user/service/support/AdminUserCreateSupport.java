package com.sunset.cms.author.system.user.service.support;

import com.sunset.cms.author.auth.service.support.CompliantTemporaryPasswordGenerator;
import com.sunset.cms.author.system.user.dto.request.AdminUserInsertInternalRequest;
import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.validation.StrongPassword;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * 신규 사용자 생성 검증·초기 비밀번호 결정·등록 파라미터 조립을 담당한다.
 * 이메일 형식·활성 부서처럼 수정 경로와 공유하는 계정 검증도 함께 둔다.
 */
@Service
@RequiredArgsConstructor
public class AdminUserCreateSupport {

    private static final OffsetDateTime DEFAULT_VALID_UNTIL =
            OffsetDateTime.of(9999, 12, 31, 0, 0, 0, 0, ZoneOffset.UTC);

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    /** 신규 생성 시 허용되는 계정 상태(LOCKED는 시스템 부여 전용이라 제외). */
    private static final Set<String> ALLOWED_ACCOUNT_STATUSES_ON_CREATE =
            Set.of("ACTIVE", "DORMANT", "SUSPENDED", "WITHDRAWN");

    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final PasswordEncoder passwordEncoder;
    private final CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator;
    private final Validator validator;

    /** 사용자ID·계정 상태·중복 ID 검증 후 로그인 ID 반환 */
    public String validateCreateUserIdAndStatus(AdminUserCreateRequest req) {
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
    public String validateCreateEmailForNewUser(AdminUserCreateRequest req) {
        String normalized = CommonUtil.blankToNull(req.email());
        if (normalized == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일은 필수입니다.");
        }
        validateEmailFormat(normalized);
        if (cmsUserAdminMapper.countByEmail(normalized) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 이메일입니다.");
        }
        return normalized;
    }

    /** 이메일 형식 검증(생성·수정 공통). */
    public void validateEmailFormat(String email) {
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일 형식이 올바르지 않습니다.");
        }
    }

    public void validateCreateRoleAndPeriod(AdminUserCreateRequest req) {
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

    /** 활성 부서만 지정할 수 있다(생성·수정 공통). */
    public void validateEnabledDepartment(Long departmentId) {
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

    public AdminUserInsertInternalRequest buildAdminUserInsertParams(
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
        AdminUserInsertInternalRequest p = new AdminUserInsertInternalRequest(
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

    public CreatePasswordPlan resolveCreatePassword(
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

    public record CreatePasswordPlan(String passwordHash, boolean mustChangePassword, String plainTemporaryForEmail) {}

    private static final class AssignedPasswordProbe {
        @StrongPassword
        private final String password;

        private AssignedPasswordProbe(String password) {
            this.password = password;
        }
    }
}
