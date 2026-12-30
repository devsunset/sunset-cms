package com.sunset.cms.worker.processing.banner;

import com.sunset.cms.worker.processing.banner.dto.response.BannerAbVariantStatsInternalResponse;
import com.sunset.cms.worker.processing.banner.mapper.BannerAbWinnerMapper;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 배너 A/B 승자 자동 적용.
 *
 * <p>기본 동작: 활성. 같은 placement+ab_group의 활성 변형이 2개 이상이고
 * <b>전 변형</b>이 최소 노출 수(기본 1,000회)에 도달하면 CTR이 가장 높은 변형의
 * 가중치를 100, 나머지를 0으로 고정하고 ab_winner_at을 기록한다.
 * 동률이면 고정하지 않고 다음 주기에 다시 판정한다.</p>
 *
 * <p>한 번 적용된 그룹(ab_winner_at 존재)과 관리자가 수동으로 100/0 고정한 그룹은
 * 재판정하지 않는다. 적용 후 관리자가 가중치를 수동 조정하면 그 값이 유지된다.</p>
 *
 * <p>설정: {@code cms.banner.ab-auto-winner.enabled}(기본 true),
 * {@code cms.banner.ab-auto-winner.min-impressions}(기본 1000, 변형별 기준).</p>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class BannerAbWinnerProcessor {

    static final long DEFAULT_MIN_IMPRESSIONS = 1000L;

    private final BannerAbWinnerMapper bannerAbWinnerMapper;

    @Value("${cms.banner.ab-auto-winner.enabled:true}")
    private boolean enabled;

    @Value("${cms.banner.ab-auto-winner.min-impressions:1000}")
    private long minImpressions;

    /**
     * A/B 그룹 전체를 판정해 승자가 정해진 그룹에 가중치 고정을 적용한다.
     *
     * @return 이번 주기에 승자를 적용한 그룹 수
     */
    @Transactional
    public int runCycle() {
        if (!enabled) {
            return 0;
        }
        long threshold = resolveMinImpressions(minImpressions);
        List<BannerAbVariantStatsInternalResponse> rows = bannerAbWinnerMapper.selectActiveAbVariantStats();
        if (rows == null || rows.isEmpty()) {
            return 0;
        }
        Map<String, List<BannerAbVariantStatsInternalResponse>> groups = new LinkedHashMap<>();
        for (BannerAbVariantStatsInternalResponse row : rows) {
            // 언어·타게팅이 다르면 별도 실험이다. 성과를 합산하거나 승자를 강제하지 않는다.
            groups.computeIfAbsent(segmentKey(row), key -> new java.util.ArrayList<>()).add(row);
        }
        int applied = 0;
        for (List<BannerAbVariantStatsInternalResponse> group : groups.values()) {
            Optional<Long> winner = decideWinner(group, threshold);
            if (winner.isEmpty()) {
                continue;
            }
            BannerAbVariantStatsInternalResponse first = group.get(0);
            int updated = bannerAbWinnerMapper.applyAbWinner(
                    first.placementCode(), first.abGroup(),
                    first.localeLang(), first.targetingText(), winner.get());
            if (updated > 0) {
                applied++;
                log.info("[BANNER-AB] winner applied: placement={} group={} winnerBannerId={} variants={}",
                        first.placementCode(), first.abGroup(), winner.get(), updated);
            }
        }
        return applied;
    }

    /**
     * 그룹 승자를 판정한다. 적용 불가 사유(변형 1개 이하, 이미 적용됨, 수동 100/0 고정,
     * 최소 노출 미달, CTR 동률)면 빈 값을 반환한다.
     */
    static Optional<Long> decideWinner(List<BannerAbVariantStatsInternalResponse> group, long minImpressions) {
        if (group == null || group.size() < 2) {
            return Optional.empty();
        }
        if (group.stream().anyMatch(row -> row.abWinnerAt() != null)) {
            return Optional.empty();
        }
        if (isManuallyFixed(group)) {
            return Optional.empty();
        }
        long threshold = resolveMinImpressions(minImpressions);
        BannerAbVariantStatsInternalResponse best = null;
        boolean tied = false;
        for (BannerAbVariantStatsInternalResponse row : group) {
            long impressions = impressions(row);
            if (impressions < threshold) {
                return Optional.empty();
            }
            if (best == null) {
                best = row;
                tied = false;
                continue;
            }
            // CTR 비교는 부동소수점 없이 clicks/impressions 교차곱으로 한다.
            long left = clicks(row) * impressions(best);
            long right = clicks(best) * impressions;
            if (left > right) {
                best = row;
                tied = false;
            } else if (left == right) {
                tied = true;
            }
        }
        return tied || best == null ? Optional.empty() : Optional.of(best.bannerId());
    }

    static String segmentKey(BannerAbVariantStatsInternalResponse row) {
        return row.placementCode() + "\n" + row.abGroup() + "\n"
                + (row.localeLang() == null ? "" : row.localeLang()) + "\n"
                + (row.targetingText() == null ? "" : row.targetingText());
    }

    /** 정확히 한 변형만 가중치 100이고 나머지가 0이면 수동 고정으로 본다. */
    static boolean isManuallyFixed(List<BannerAbVariantStatsInternalResponse> group) {
        long hundreds = group.stream().filter(row -> weight(row) == 100).count();
        long zeros = group.stream().filter(row -> weight(row) == 0).count();
        return hundreds == 1 && zeros == group.size() - 1;
    }

    static long resolveMinImpressions(long configured) {
        return configured < 1 ? DEFAULT_MIN_IMPRESSIONS : configured;
    }

    private static int weight(BannerAbVariantStatsInternalResponse row) {
        return row.abWeight() == null ? 50 : row.abWeight();
    }

    private static long impressions(BannerAbVariantStatsInternalResponse row) {
        return row.impressions() == null ? 0L : row.impressions();
    }

    private static long clicks(BannerAbVariantStatsInternalResponse row) {
        return row.clicks() == null ? 0L : row.clicks();
    }
}
