package com.sunset.cms.worker.processing.alert.dto.response;

import java.time.OffsetDateTime;

/** 만료 임박·만료 콘텐츠 조회 행(알림 발송 대상). */
public record ExpiringContentInternalResponse(
        long contentId,
        String title,
        String authorId,
        OffsetDateTime expiresAt) {
}
