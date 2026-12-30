package com.sunset.cms.author.site.banner.dto.response;

import java.time.OffsetDateTime;

/**
 * BannerStatsInternalResponse 레코드.
 *
 * 배너별 노출·클릭 집계 행(cms_banner_event). A/B 그룹·변형 성과 비교에 쓴다.
 */
public record BannerStatsInternalResponse(
        Long bannerId,
        String title,
        String placementCode,
        String abGroup,
        String abVariant,
        Integer abWeight,
        Long impressions,
        Long clicks,
        Boolean active,
        OffsetDateTime abWinnerAt,
        String localeLang,
        String targetingText) {}
