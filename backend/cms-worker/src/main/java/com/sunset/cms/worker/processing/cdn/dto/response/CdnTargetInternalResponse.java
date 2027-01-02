package com.sunset.cms.worker.processing.cdn.dto.response;

/** 발행 후처리에서 쓰는 CDN 대상 조회 전용 모델. */
public record CdnTargetInternalResponse(
        Long id,
        String name,
        String webhookUrl,
        String publicBaseUrl,
        String signingSecretEncrypted,
        int timeoutSeconds,
        int maxAttempts) {}
