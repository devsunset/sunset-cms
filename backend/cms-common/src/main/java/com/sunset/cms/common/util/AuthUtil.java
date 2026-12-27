package com.sunset.cms.common.util;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import org.springframework.security.core.Authentication;

/**
 * AuthUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AuthUtil {

    private AuthUtil() {}

    /**
     * 인증 정보에서 특정 Principal 타입을 강제 추출한다.
     *
     * @param authentication 인증 객체
     * @param principalType Principal 타입
     * @param unauthorizedMessage {@code BusinessException(ErrorCode.UNAUTHORIZED)}에 사용할 메시지(선택)
     */
    public static <T> T requirePrincipal(
            Authentication authentication, Class<T> principalType, String unauthorizedMessage) {
        boolean authenticated =
                authentication != null && authentication.isAuthenticated();
        Object principalObj = authentication == null ? null : authentication.getPrincipal();
        boolean principalMatches = principalObj != null && principalType.isInstance(principalObj);

        if (!authenticated || !principalMatches) {
            if (unauthorizedMessage != null && !unauthorizedMessage.isBlank()) {
                throw new BusinessException(ErrorCode.UNAUTHORIZED, unauthorizedMessage);
            }
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        return principalType.cast(principalObj);
    }

    /** {@link #requirePrincipal(Authentication, Class, String)}의 메시지 없는 UNAUTHORIZED 버전. */
    public static <T> T requirePrincipal(Authentication authentication, Class<T> principalType) {
        return requirePrincipal(authentication, principalType, null);
    }
}

