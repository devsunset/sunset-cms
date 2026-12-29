package com.sunset.cms.author.auth.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String ACTIVE = "ACTIVE";
    /** 존재하지 않는 계정용 더미 BCrypt 해시(타이밍 균일화 전용, 실제 자격 아님). */
    private static final String DUMMY_PASSWORD_HASH =
            "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";
    private static final String LOCKED = "LOCKED";

    private final AuthMapper authMapper;
    private final FailedPasswordAttemptService failedPasswordAttemptService;
    private final PasswordEncoder passwordEncoder;
    private final FindByIndexNameSessionRepository<? extends Session> sessionRepository;

    @Value("${cms.auth.max-failed-password-attempts-before-lock:5}")
    private int maxFailedPasswordAttemptsBeforeLock;

    /**
     * 로그인 자격 증명 검증 및 마지막 로그인 시각 갱신.
     * 비밀번호 실패 누적·잠금(LOCKED)은 DB(`failed_login_count`)만 사용한다.
     * Spring Session 생성은
     * {@link com.sunset.cms.author.auth.controller.AuthController}에서
     * 처리한다.
     */
    @Transactional
    public UserEntity authenticateUser(String username, String password) {
        if (username == null) {
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        UserEntity user = authMapper.selectByUsername(username);
        if (user == null) {
            // 계정 존재 여부를 타이밍으로 알 수 없게 더미 해시로도 검증 비용을 치른다.
            passwordEncoder.matches(password == null ? "" : password, DUMMY_PASSWORD_HASH);
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        if (LOCKED.equals(user.accountStatus())
                && user.lockedUntil() != null
                && OffsetDateTime.now().isAfter(user.lockedUntil())) {
            // 잠금 기간이 지나면 자동 해제한다(특정 계정 무기한 잠금 DoS 방지).
            authMapper.unlockExpiredAccount(user.userId());
            user = authMapper.selectByUsername(username);
        }

        if (!passwordEncoder.matches(password, user.password())) {
            if (ACTIVE.equals(user.accountStatus())) {
                failedPasswordAttemptService.incrementFailedPasswordForActiveUser(
                        user.userId(), maxFailedPasswordAttemptsBeforeLock);
            }
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        // 잠금 여부는 비밀번호 검증 뒤에만 알린다(계정 열거 방지).
        if (LOCKED.equals(user.accountStatus())) {
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED);
        }

        authMapper.resetFailedLoginCount(user.userId());

        if (!ACTIVE.equals(user.accountStatus())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "비활성화된 계정입니다.");
        }

        OffsetDateTime now = OffsetDateTime.now();
        if (now.isBefore(user.validFrom()) || now.isAfter(user.validUntil())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "계정 사용 가능 기간이 아닙니다.");
        }

        authMapper.updateLastLoginAt(user.userId());
        return user;
    }

    /**
     * DB cms_user + cms_role 조인 결과. roleName은 Spring Security ROLE_ 접두사용.
     * <p>{@code mustChangePassword}는 JDBC/MyBatis가 {@link Boolean}으로 매핑하므로 박스 타입으로 둔다(원시 {@code boolean}이면
     * 생성자 시그니처 불일치로 {@code selectByUsername} 매핑 실패).</p>
     */
    public record UserEntity(
            String userId,
            String displayName,
            String email,
            String password,
            String roleId,
            String roleName,
            String accountStatus,
            OffsetDateTime validFrom,
            OffsetDateTime validUntil,
            Boolean mustChangePassword,
            OffsetDateTime lockedUntil) {}

    public int countActiveSessionsByUsername(String username) {
        if (username == null || username.isBlank()) {
            return 0;
        }
        Map<String, ? extends Session> sessions = sessionRepository.findByIndexNameAndIndexValue(
                FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, username);
        return sessions != null ? sessions.size() : 0;
    }

    public int invalidateAllSessionsByUsername(String username) {
        if (username == null || username.isBlank()) {
            return 0;
        }
        Map<String, ? extends Session> sessions = sessionRepository.findByIndexNameAndIndexValue(
                FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, username);
        Map<String, ? extends Session> safe = sessions != null ? sessions : Collections.emptyMap();
        for (String sessionId : safe.keySet()) {
            sessionRepository.deleteById(sessionId);
        }
        return safe.size();
    }

    /** 현재 세션만 남기고 같은 사용자의 다른 세션을 모두 끊는다(비밀번호 변경 시 본인 세션 유지). */
    public int invalidateOtherSessionsByUsername(String username, String keepSessionId) {
        if (username == null || username.isBlank()) {
            return 0;
        }
        Map<String, ? extends Session> sessions = sessionRepository.findByIndexNameAndIndexValue(
                FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, username);
        Map<String, ? extends Session> safe = sessions != null ? sessions : Collections.emptyMap();
        int removed = 0;
        for (String sessionId : safe.keySet()) {
            if (!sessionId.equals(keepSessionId)) {
                sessionRepository.deleteById(sessionId);
                removed++;
            }
        }
        return removed;
    }
}
