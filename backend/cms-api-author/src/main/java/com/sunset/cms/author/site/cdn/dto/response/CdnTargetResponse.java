package com.sunset.cms.author.site.cdn.dto.response;

import java.time.OffsetDateTime;

/** CDN 대상 화면 응답. 서명 키는 설정 여부만 알려준다. */
public record CdnTargetResponse(
        Long id,
        String name,
        String provider,
        String webhookUrl,
        String publicBaseUrl,
        boolean signingSecretConfigured,
        boolean enabled,
        int timeoutSeconds,
        int maxAttempts,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    /** 내부 행을 화면 응답으로 변환한다. */
    public static CdnTargetResponse from(CdnTargetInternalResponse row) {
        return new CdnTargetResponse(
                row.id(),
                row.name(),
                row.provider(),
                row.webhookUrl(),
                row.publicBaseUrl(),
                row.signingSecretEncrypted() != null && !row.signingSecretEncrypted().isBlank(),
                row.enabled(),
                row.timeoutSeconds(),
                row.maxAttempts(),
                row.createdAt(),
                row.updatedAt());
    }
}
