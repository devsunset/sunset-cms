package com.sunset.cms.author.site.banners.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
/**
 * BannerUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record BannerUpsertRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 80) String placementCode,
        @Size(max = 500) String imageUrl,
        String bodyHtml,
        @Size(max = 500) String linkUrl,
        @NotBlank @Size(max = 20) @Pattern(regexp = "SELF|BLANK", message = "targetWindow는 SELF 또는 BLANK여야 합니다.") String targetWindow,
        Integer sortOrder,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Boolean active) {}
