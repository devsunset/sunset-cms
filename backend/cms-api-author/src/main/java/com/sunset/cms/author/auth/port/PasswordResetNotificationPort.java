package com.sunset.cms.author.auth.port;

/**
 * PasswordResetNotificationPort 인터페이스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public interface PasswordResetNotificationPort {

    /**
     * @param actorUserId actor login id ({@code cms_user.userid})
     * @param actorDisplayName actor display name
     * @param targetLoginId target login id
     * @param targetDisplayName target display name ({@code cms_user.username})
     * @param email nullable
     * @param plainTemporaryPassword plain temp password
     */
    void notifyTemporaryPasswordIssued(
            String actorUserId,
            String actorDisplayName,
            String targetLoginId,
            String targetDisplayName,
            String email,
            String plainTemporaryPassword);
}
