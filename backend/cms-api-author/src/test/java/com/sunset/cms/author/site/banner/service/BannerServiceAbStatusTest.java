package com.sunset.cms.author.site.banner.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.banner.dto.response.BannerStatsInternalResponse;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 관리자 성과 표의 A/B 자동 승자 상태 판정 테스트. */
class BannerServiceAbStatusTest {

    private static BannerStatsInternalResponse row(
            long id, int weight, long impressions, long clicks, boolean active,
            OffsetDateTime winnerAt) {
        return new BannerStatsInternalResponse(
                id, "배너" + id, "HOME_HERO", "hero", id == 1 ? "A" : "B",
                weight, impressions, clicks, active, winnerAt, "ko", null);
    }

    @Test
    void runningUntilAllVariantsReachThreshold() {
        var a = row(1, 50, 5000, 100, true, null);
        var b = row(2, 50, 10, 1, true, null);

        assertThat(BannerService.abStatus(a, List.of(a, b), true, 1000)).isEqualTo("RUNNING");
    }

    @Test
    void tieAfterThresholdIsReported() {
        var a = row(1, 50, 1000, 10, true, null);
        var b = row(2, 50, 2000, 20, true, null);

        assertThat(BannerService.abStatus(a, List.of(a, b), true, 1000)).isEqualTo("TIE");
    }

    @Test
    void autoWinnerAndEliminatedAfterApply() {
        OffsetDateTime at = OffsetDateTime.now();
        var a = row(1, 100, 1000, 30, true, at);
        var b = row(2, 0, 1000, 10, true, at);

        assertThat(BannerService.abStatus(a, List.of(a, b), true, 1000)).isEqualTo("AUTO_WINNER");
        assertThat(BannerService.abStatus(b, List.of(a, b), true, 1000)).isEqualTo("AUTO_ELIMINATED");
    }

    @Test
    void manualAdjustmentAfterAutoApplyIsReported() {
        var a = row(1, 70, 1000, 30, true, OffsetDateTime.now());

        assertThat(BannerService.abStatus(a, List.of(a), true, 1000)).isEqualTo("MANUAL_ADJUSTED");
    }

    @Test
    void disabledAndInactiveAreReported() {
        var a = row(1, 50, 5000, 100, true, null);
        var b = row(2, 50, 5000, 50, true, null);
        var inactive = row(2, 50, 5000, 50, false, null);

        assertThat(BannerService.abStatus(a, List.of(a, b), false, 1000)).isEqualTo("DISABLED");
        assertThat(BannerService.abStatus(inactive, null, true, 1000)).isEqualTo("INACTIVE");
    }
}
