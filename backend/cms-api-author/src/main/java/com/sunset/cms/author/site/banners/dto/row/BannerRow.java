package com.sunset.cms.author.site.banners.dto.row;

import java.time.OffsetDateTime;
/**
 * BannerRow 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record BannerRow(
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
        Boolean active,
        OffsetDateTime updatedAt) {}
