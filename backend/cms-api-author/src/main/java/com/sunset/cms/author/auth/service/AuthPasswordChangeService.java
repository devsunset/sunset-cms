package com.sunset.cms.author.auth.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * AuthPasswordChangeService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class AuthPasswordChangeService {

    private final AuthMapper authMapper;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;

    @Transactional
    public void changePassword(String userId, String currentPassword, String newPassword) {
        AuthService.UserEntity user = authMapper.selectByUserId(userId);
        if (user == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (!passwordEncoder.matches(currentPassword, user.password())) {
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }
        if (currentPassword.equals(newPassword)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "새 비밀번호는 현재 비밀번호와 달라야 합니다.");
        }
        String hash = passwordEncoder.encode(newPassword);
        authMapper.updatePasswordHashAndMustChange(userId, hash, false);
        // 비밀번호 변경 전 세션은 전부 끊는다(탈취 세션 유지 방지). 본인도 재로그인한다.
        authService.invalidateAllSessionsByUsername(userId);
    }
}
