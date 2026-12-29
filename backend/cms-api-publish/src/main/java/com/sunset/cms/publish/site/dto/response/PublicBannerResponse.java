package com.sunset.cms.publish.site.dto.response;

import java.util.Map;

/**
 * PublicBannerResponse 레코드.
 *
 * 공개 배너 응답. bodyHtml 원문 대신 태그를 제거한 bodyText만 제공한다.
 * 이미지·링크 URL은 http/https 또는 사이트 내부 경로만 통과시킨다.
 */
public record PublicBannerResponse(
        Long id,
        String title,
        String placementCode,
        String imageUrl,
        String bodyText,
        String linkUrl,
        String targetWindow,
        Integer sortOrder,
        String locale,
        Map<String, Object> targeting,
        String abGroup,
        String abVariant,
        Integer abWeight) {}
