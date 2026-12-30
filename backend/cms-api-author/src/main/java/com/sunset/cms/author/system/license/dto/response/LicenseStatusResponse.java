package com.sunset.cms.author.system.license.dto.response;

/** 라이선스 상태 응답. status: NOT_CONFIGURED/VALID/EXPIRED/INVALID. */
public record LicenseStatusResponse(
        String status,
        String customer,
        String expiresAt,
        Integer maxUsers,
        long userCount,
        long contentCount,
        String message) {
}
