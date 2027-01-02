package com.sunset.cms.author.content.content.dto.response;

import java.time.LocalDateTime;

/** cms_content_lock 행 + 보유자 표시명. 토큰 해시는 서비스 내부 판정에만 쓴다. */
public record ContentLockInternalResponse(
        Long contentId,
        String lockedBy,
        String holderUsername,
        String lockTokenHash,
        LocalDateTime acquiredAt,
        LocalDateTime heartbeatAt,
        LocalDateTime expiresAt) {
}
