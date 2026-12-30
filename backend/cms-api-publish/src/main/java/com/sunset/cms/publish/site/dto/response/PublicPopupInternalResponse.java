package com.sunset.cms.publish.site.dto.response;

import java.time.OffsetDateTime;

/**
 * PublicPopupInternalResponse 레코드.
 *
 * cms_popup 공개 조회 행. bodyHtml은 공개 응답에 그대로 내보내지 않고
 * 서비스에서 텍스트로 변환한다(백엔드에 HTML 정제기가 없음).
 */
public record PublicPopupInternalResponse(
        Long id,
        String title,
        String channel,
        String targetPath,
        String contentType,
        String bodyHtml,
        String imageUrl,
        String linkUrl,
        Boolean openInNewWindow,
        Boolean hideForDay,
        String dismissPolicy,
        Integer dismissDays,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Integer priority) {}
