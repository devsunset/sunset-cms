package com.sunset.cms.publish.site.dto.response;

import java.util.Map;

/**
 * 공개 화면이 한 번에 읽는 사이트 설정: 브랜딩, 기능 토글, 동의 배너 정보.
 * branding의 null 항목은 공개 화면이 환경변수·기본값으로 폴백한다.
 */
public record PublicSiteConfigResponse(
        Branding branding,
        Map<String, Boolean> features,
        Consent consent) {

    public record Branding(
            String siteName,
            String primaryColor,
            boolean hasLogo,
            boolean hasFavicon,
            long version) {
    }

    public record Consent(
            boolean bannerEnabled,
            boolean policyPublished,
            int policyVersion,
            String bannerMessage) {
    }
}
