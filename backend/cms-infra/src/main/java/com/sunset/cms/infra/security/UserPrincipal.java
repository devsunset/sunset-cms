package com.sunset.cms.infra.security;

import java.io.Serializable;
import java.security.Principal;

/**
 * UserPrincipal 레코드.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public record UserPrincipal(
        String userId, String displayName, String role, String roleId, boolean mustChangePassword)
        implements Serializable, Principal {

    private static final long serialVersionUID = 1L;

    /**
     * 세션 등에 {@link UserPrincipal}은 있으나 {@code userId}가 비어 있는 경우(필터·API 공통 메시지).
     */
    public static final String MISSING_USER_ID_MESSAGE = "인증 정보를 확인할 수 없습니다.";

    @Override
    public String getName() {
        return userId;
    }
}
