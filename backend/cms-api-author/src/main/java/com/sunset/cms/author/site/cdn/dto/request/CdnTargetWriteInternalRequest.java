package com.sunset.cms.author.site.cdn.dto.request;

/** cms_cdn_target 등록·수정용 내부 파라미터. 서명 키는 암호문만 담는다. */
public record CdnTargetWriteInternalRequest(
        Long id,
        String name,
        String provider,
        String webhookUrl,
        String publicBaseUrl,
        String signingSecretEncrypted,
        boolean enabled,
        int timeoutSeconds,
        int maxAttempts,
        String actorUserId) {}
