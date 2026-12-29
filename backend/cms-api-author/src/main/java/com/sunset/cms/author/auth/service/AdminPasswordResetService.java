package com.sunset.cms.author.auth.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.author.auth.port.PasswordResetNotificationPort;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 사용자 관리 권한(USER_ADMIN·UPDATE) 보유자가 임시 비밀번호를 재발급하고,
 * 최초 로그인 시 변경을 강제한다. 최고 관리자 계정의 비밀번호는
 * 최고 관리자만 초기화할 수 있다(위임받은 관리자의 계정 탈취 방지).
 */
@Service
/**
 * AdminPasswordResetService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AdminPasswordResetService {

    private final AuthMapper authMapper;
    private final AuthService authService;
    private final PasswordEncoder passwordEncoder;
    private final PasswordResetNotificationPort passwordResetNotificationPort;
    private final CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator;

    public AdminPasswordResetService(
            AuthMapper authMapper,
            AuthService authService,
            PasswordEncoder passwordEncoder,
            PasswordResetNotificationPort passwordResetNotificationPort,
            CompliantTemporaryPasswordGenerator compliantTemporaryPasswordGenerator) {
        this.authMapper = authMapper;
        this.authService = authService;
        this.passwordEncoder = passwordEncoder;
        this.passwordResetNotificationPort = passwordResetNotificationPort;
        this.compliantTemporaryPasswordGenerator = compliantTemporaryPasswordGenerator;
    }

    @Transactional
    public void resetPasswordForUser(String targetUserId, UserPrincipal actor) {
        if (actor == null || actor.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        AuthService.UserEntity user = authMapper.selectByUserId(targetUserId);
        if (user == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if ("SUPER_ADMIN".equals(user.roleId()) && !"ROLE_SUPER_ADMIN".equals(actor.role())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        String plain = compliantTemporaryPasswordGenerator.generate();
        String hash = passwordEncoder.encode(plain);
        authMapper.updatePasswordHashAndMustChange(targetUserId, hash, true);
        authService.invalidateAllSessionsByUsername(user.userId());
        passwordResetNotificationPort.notifyTemporaryPasswordIssued(
                actor.userId(),
                actor.displayName(),
                user.userId(),
                user.displayName(),
                user.email(),
                plain);
    }
}
