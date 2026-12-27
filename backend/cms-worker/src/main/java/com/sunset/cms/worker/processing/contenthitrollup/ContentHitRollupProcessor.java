package com.sunset.cms.worker.processing.contenthitrollup;

import com.sunset.cms.worker.processing.contenthitrollup.service.ContentHitRollupTransactionService;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * raw event 기반 hour/referrer/user-agent 요약을 분 단위 배치로 재계산한다.
 */
@Component
@RequiredArgsConstructor
@Slf4j
/**
 * ContentHitRollupProcessor 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */
public class ContentHitRollupProcessor {

    private static final ZoneId HIT_TIME_ZONE = ZoneId.of("Asia/Seoul");

    private final ContentHitRollupTransactionService contentHitRollupTransactionService;
    private final MeterRegistry meterRegistry;

    @Value("${cms.worker.daemon.content-hit-rollup.lookback-days:2}")
    private int lookbackDays;

    @Value("${cms.worker.daemon.content-hit-rollup.referrer-enabled:true}")
    private boolean referrerEnabled;

    @Value("${cms.worker.daemon.content-hit-rollup.referrer-top-n:20}")
    private int referrerTopN;

    @Value("${cms.worker.daemon.content-hit-rollup.user-agent-enabled:true}")
    private boolean userAgentEnabled;

    @Value("${cms.worker.daemon.content-hit-rollup.user-agent-top-n:20}")
    private int userAgentTopN;
    private final AtomicBoolean schemaWarned = new AtomicBoolean(false);

    /**
     * 한 사이클: 최근 N일의 hour/referrer/user-agent 요약 재계산.
     */
    public void runRollupCycle() {
        long startedNanos = System.nanoTime();
        try {
            if (!contentHitRollupTransactionService.isRollupSchemaCompatible()) {
                if (schemaWarned.compareAndSet(false, true)) {
                    log.warn(
                            "[CONTENT-HIT-ROLLUP] incompatible DB schema detected. "
                                    + "Skip rollup until DB schema is migrated to latest Flyway version");
                }
                return;
            }
            schemaWarned.set(false);
            List<LocalDate> targetDates = buildTargetDates(Math.max(lookbackDays, 1));
            int rebuiltHourRows = contentHitRollupTransactionService.rebuildHourSummaryForDates(targetDates);
            int rebuiltRefRows = 0;
            if (referrerEnabled) {
                rebuiltRefRows = contentHitRollupTransactionService.rebuildReferrerSummaryForDates(
                        targetDates, referrerTopN);
            }
            int rebuiltUaRows = 0;
            if (userAgentEnabled) {
                rebuiltUaRows = contentHitRollupTransactionService.rebuildUserAgentSummaryForDates(
                        targetDates, userAgentTopN);
            }
            log.debug(
                    "[CONTENT-HIT-ROLLUP] dates={} rebuiltHourRows={} rebuiltRefRows={} rebuiltUaRows={} referrerEnabled={} "
                            + "refTopN={} userAgentEnabled={} uaTopN={}",
                    targetDates,
                    rebuiltHourRows,
                    rebuiltRefRows,
                    rebuiltUaRows,
                    referrerEnabled,
                    referrerTopN,
                    userAgentEnabled,
                    userAgentTopN);
        } finally {
            meterRegistry.timer("cms.content.hit.rollup.cycle")
                    .record(Duration.ofNanos(System.nanoTime() - startedNanos));
        }
    }

    private static List<LocalDate> buildTargetDates(int days) {
        LocalDate todayUtc = LocalDate.now(HIT_TIME_ZONE);
        List<LocalDate> dates = new ArrayList<>(days);
        for (int i = 0; i < days; i++) {
            dates.add(todayUtc.minusDays(i));
        }
        return dates;
    }
}
