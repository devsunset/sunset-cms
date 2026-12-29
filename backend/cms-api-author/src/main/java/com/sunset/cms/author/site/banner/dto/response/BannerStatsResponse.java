package com.sunset.cms.author.site.banner.dto.response;

import com.sunset.cms.author.site.banner.dto.row.BannerStatsRow;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * BannerStatsResponse 레코드.
 *
 * 배너 성과 응답. ctr은 노출 대비 클릭 비율(%)이며 노출이 없으면 0이다.
 * abStatus는 A/B 자동 승자 상태다: NOT_AB(A/B 아님)·RUNNING(판정 전)·TIE(최소 노출 도달했으나
 * CTR 동률이라 보류)·AUTO_WINNER/AUTO_ELIMINATED(자동 고정됨)·MANUAL_FIXED/MANUAL_ELIMINATED
 * (수동 100/0 고정)·MANUAL_ADJUSTED(자동 고정 후 수동 조정, 재판정 안 함)·
 * DISABLED(자동 적용 꺼짐)·INACTIVE(비활성이라 판정 제외).
 */
public record BannerStatsResponse(
        Long bannerId,
        String title,
        String placementCode,
        String abGroup,
        String abVariant,
        Integer abWeight,
        Long impressions,
        Long clicks,
        double ctr,
        String abStatus,
        OffsetDateTime abWinnerAt,
        boolean abAutoWinnerEnabled,
        long abMinImpressions) {

    public static BannerStatsResponse from(BannerStatsRow row) {
        return from(row, "NOT_AB", true, 1000L);
    }

    public static BannerStatsResponse from(
            BannerStatsRow row, String abStatus, boolean abAutoWinnerEnabled, long abMinImpressions) {
        long impressions = row.impressions() == null ? 0 : row.impressions();
        long clicks = row.clicks() == null ? 0 : row.clicks();
        double ctr = impressions == 0 ? 0 : Math.round(clicks * 10000.0 / impressions) / 100.0;
        return new BannerStatsResponse(
                row.bannerId(), row.title(), row.placementCode(), row.abGroup(), row.abVariant(),
                row.abWeight(), impressions, clicks, ctr, abStatus, row.abWinnerAt(),
                abAutoWinnerEnabled, abMinImpressions);
    }

    public static List<BannerStatsResponse> fromList(List<BannerStatsRow> rows) {
        return rows == null ? List.of() : rows.stream().map(BannerStatsResponse::from).toList();
    }
}
