package com.sunset.cms.author.auth.service;

import com.sunset.cms.author.auth.mapper.AuthMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthPasswordChangeService {

    private final AuthMapper authMapper;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;

    @Transactional
    public void changePassword(String userId, String currentPassword, String newPassword, String keepSessionId) {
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
        // 다른 세션은 전부 끊고(탈취 세션 유지 방지) 현재 세션만 유지한다.
        authService.invalidateOtherSessionsByUsername(userId, keepSessionId);
    }
}
