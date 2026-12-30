package com.sunset.cms.publish.site.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * PublicBannerInternalResponse 레코드.
 *
 * cms_banner 공개 조회 행. bodyHtml은 공개 응답에 그대로 내보내지 않고
 * 서비스에서 텍스트로 변환한다(백엔드에 HTML 정제기가 없음).
 */
public record PublicBannerInternalResponse(
        Long id,
        String title,
        String placementCode,
        String imageUrl,
        String bodyHtml,
        String linkUrl,
        String targetWindow,
        Integer sortOrder,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        String locale,
        Map<String, Object> targeting,
        String abGroup,
        String abVariant,
        Integer abWeight) {}
