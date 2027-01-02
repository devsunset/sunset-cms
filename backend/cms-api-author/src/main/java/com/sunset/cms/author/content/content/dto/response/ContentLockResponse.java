package com.sunset.cms.author.content.content.dto.response;

import java.time.LocalDateTime;

/**
 * 콘텐츠 편집 잠금 상태 응답.
 *
 * <p>{@code lockToken}은 잠금을 보유한 본인에게만 내려간다. 저장·하트비트·해제
 * 요청에 함께 보내야 하며, 다른 사용자에게는 보유자 정보만 보인다.</p>
 */
public record ContentLockResponse(
        Long contentId,
        boolean locked,
        boolean ownedByMe,
        String holderUserId,
        String holderUsername,
        LocalDateTime acquiredAt,
        LocalDateTime heartbeatAt,
        LocalDateTime expiresAt,
        String lockToken) {

    public static ContentLockResponse unlocked(Long contentId) {
        return new ContentLockResponse(contentId, false, false, null, null, null, null, null, null);
    }
}
