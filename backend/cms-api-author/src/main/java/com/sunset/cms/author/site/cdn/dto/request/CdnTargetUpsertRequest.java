package com.sunset.cms.author.site.cdn.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * CDN 대상 등록·수정 요청.
 * signingSecret이 비어 있으면 기존 저장값을 유지하고, clearSigningSecret이 true면 지운다.
 */
public record CdnTargetUpsertRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Size(max = 30) String provider,
        @NotBlank @Size(max = 1000) String webhookUrl,
        @Size(max = 1000) String publicBaseUrl,
        @Size(max = 1000) String signingSecret,
        boolean clearSigningSecret,
        boolean enabled,
        @Min(1) @Max(30) int timeoutSeconds,
        @Min(1) @Max(5) int maxAttempts) {}
