package com.sunset.cms.author.site.cdn.dto.response;

import java.time.OffsetDateTime;

/** cms_cdn_target 조회 전용 모델. 서명 키 암호문은 API 응답에 내보내지 않는다. */
public record CdnTargetInternalResponse(
        Long id,
        String name,
        String provider,
        String webhookUrl,
        String publicBaseUrl,
        String signingSecretEncrypted,
        boolean enabled,
        int timeoutSeconds,
        int maxAttempts,
        String createdBy,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {}
