package com.sunset.cms.worker.processing.banner.dto.response;

import java.time.OffsetDateTime;

/**
 * 활성 A/B 배너 변형별 노출·클릭 집계 행. 승자 자동 적용 판정에 쓴다.
 */
public record BannerAbVariantStatsInternalResponse(
        Long bannerId,
        String placementCode,
        String abGroup,
        String abVariant,
        Integer abWeight,
        OffsetDateTime abWinnerAt,
        Long impressions,
        Long clicks,
        String localeLang,
        String targetingText) {}
