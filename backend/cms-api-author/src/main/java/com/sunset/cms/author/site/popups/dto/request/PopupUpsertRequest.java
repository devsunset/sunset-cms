package com.sunset.cms.author.site.popups.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
/**
 * PopupUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PopupUpsertRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 20) String channel,
        @Size(max = 500) String targetPath,
        @NotBlank @Size(max = 20) String contentType,
        String bodyHtml,
        @Size(max = 500) String imageUrl,
        @Size(max = 500) String linkUrl,
        Boolean openInNewWindow,
        Boolean hideForDay,
        @NotBlank @Size(max = 20) String dismissPolicy,
        Integer dismissDays,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Integer priority,
        Boolean active) {}
