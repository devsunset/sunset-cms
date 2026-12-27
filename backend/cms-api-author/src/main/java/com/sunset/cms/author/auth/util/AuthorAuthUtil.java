package com.sunset.cms.author.auth.util;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;

/**
 * AuthorAuthUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AuthorAuthUtil {

    private AuthorAuthUtil() {}

    /** {@link UserPrincipal#MISSING_USER_ID_MESSAGE} 와 동일(필터와 메시지 일치). */
    public static final String UNAUTHORIZED_MESSAGE = UserPrincipal.MISSING_USER_ID_MESSAGE;

    public static UserPrincipal requireUserPrincipal(UserPrincipal principal) {
        if (principal == null || principal.userId() == null || principal.userId().isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, UNAUTHORIZED_MESSAGE);
        }
        return principal;
    }

    public static String requireUserId(UserPrincipal principal) {
        return requireUserPrincipal(principal).userId();
    }
}

