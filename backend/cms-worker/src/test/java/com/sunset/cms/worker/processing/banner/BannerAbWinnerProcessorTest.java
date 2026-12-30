package com.sunset.cms.worker.processing.banner;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.worker.processing.banner.dto.response.BannerAbVariantStatsInternalResponse;
import com.sunset.cms.worker.processing.banner.mapper.BannerAbWinnerMapper;
import java.lang.reflect.Field;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/** A/B 승자 자동 적용 판정 규칙 테스트. */
class BannerAbWinnerProcessorTest {

    private static BannerAbVariantStatsInternalResponse row(
            long id, int weight, long impressions, long clicks, OffsetDateTime winnerAt) {
        return new BannerAbVariantStatsInternalResponse(
                id, "HOME_HERO", "hero", id == 1 ? "A" : "B", weight, winnerAt, impressions, clicks,
                "ko", null);
    }

    @Test
    void picksHighestCtrWhenAllVariantsReachMinImpressions() {
        var group = List.of(row(1, 50, 1000, 10, null), row(2, 50, 2000, 50, null));

        assertThat(BannerAbWinnerProcessor.decideWinner(group, 1000)).contains(2L);
    }

    @Test
    void waitsUntilEveryVariantReachesMinImpressions() {
        var group = List.of(row(1, 50, 5000, 500, null), row(2, 50, 999, 90, null));

        assertThat(BannerAbWinnerProcessor.decideWinner(group, 1000)).isEmpty();
    }

    @Test
    void tieDoesNotApply() {
        var group = List.of(row(1, 50, 1000, 10, null), row(2, 50, 2000, 20, null));

        assertThat(BannerAbWinnerProcessor.decideWinner(group, 1000)).isEmpty();
    }

    @Test
    void alreadyAppliedOrManuallyFixedGroupIsNotRejudged() {
        var applied = List.of(
                row(1, 100, 1000, 10, OffsetDateTime.now()),
                row(2, 0, 1000, 90, OffsetDateTime.now()));
        var manual = List.of(row(1, 100, 1000, 10, null), row(2, 0, 1000, 90, null));

        assertThat(BannerAbWinnerProcessor.decideWinner(applied, 1000)).isEmpty();
        assertThat(BannerAbWinnerProcessor.decideWinner(manual, 1000)).isEmpty();
    }

    @Test
    void singleVariantIsNotJudged() {
        assertThat(BannerAbWinnerProcessor.decideWinner(
                List.of(row(1, 50, 5000, 500, null)), 1000)).isEmpty();
    }

    @Test
    void runCycleAppliesWinnerOnce() throws Exception {
        BannerAbWinnerMapper mapper = mock(BannerAbWinnerMapper.class);
        when(mapper.selectActiveAbVariantStats()).thenReturn(List.of(
                row(1, 50, 1000, 10, null), row(2, 50, 1000, 30, null)));
        when(mapper.applyAbWinner("HOME_HERO", "hero", "ko", null, 2L)).thenReturn(2);
        BannerAbWinnerProcessor processor = new BannerAbWinnerProcessor(mapper);
        setField(processor, "enabled", true);
        setField(processor, "minImpressions", 1000L);

        assertThat(processor.runCycle()).isEqualTo(1);
        verify(mapper).applyAbWinner("HOME_HERO", "hero", "ko", null, 2L);
    }

    @Test
    void disabledRunCycleDoesNothing() throws Exception {
        BannerAbWinnerMapper mapper = mock(BannerAbWinnerMapper.class);
        BannerAbWinnerProcessor processor = new BannerAbWinnerProcessor(mapper);
        setField(processor, "enabled", false);
        setField(processor, "minImpressions", 1000L);

        assertThat(processor.runCycle()).isZero();
    }

    private static void setField(Object target, String name, Object value) throws Exception {
        Field field = target.getClass().getDeclaredField(name);
        field.setAccessible(true);
        field.set(target, value);
    }
}
