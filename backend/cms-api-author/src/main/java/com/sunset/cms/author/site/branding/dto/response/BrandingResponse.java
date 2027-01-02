package com.sunset.cms.author.site.branding.dto.response;

import java.time.OffsetDateTime;

/**
 * 관리자 브랜딩 화면 응답. null 항목은 설치 환경변수·기본값이 적용 중이라는 뜻이다.
 * logoUrl/faviconUrl은 관리자 미리보기용 인증 경로이며, 없으면 null이다.
 */
public record BrandingResponse(
        String siteName,
        String primaryColor,
        String logoUrl,
        String faviconUrl,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
