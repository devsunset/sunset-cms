package com.sunset.cms.author.site.popup.dto.response;

import java.time.OffsetDateTime;
/**
 * PopupInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PopupInternalResponse(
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
        Integer priority,
        Boolean active,
        OffsetDateTime updatedAt) {}
