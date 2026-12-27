package com.sunset.cms.publish.site.dto.response;

import java.time.OffsetDateTime;

/**
 * PublicPopupResponse 레코드.
 *
 * 공개 팝업 응답. bodyHtml 원문 대신 태그를 제거한 bodyText만 제공한다.
 * exposeTo는 dismissPolicy=UNTIL_END의 숨김 만료 계산에 프론트가 사용한다.
 */
public record PublicPopupResponse(
        Long id,
        String title,
        String channel,
        String targetPath,
        String contentType,
        String bodyText,
        String imageUrl,
        String linkUrl,
        Boolean openInNewWindow,
        Boolean hideForDay,
        String dismissPolicy,
        Integer dismissDays,
        Integer priority,
        OffsetDateTime exposeTo) {}
