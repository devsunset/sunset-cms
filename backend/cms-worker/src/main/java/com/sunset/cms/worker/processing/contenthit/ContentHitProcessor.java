package com.sunset.cms.worker.processing.contenthit;

import com.sunset.cms.worker.processing.contenthit.dto.params.ContentHitFlushedRow;
import com.sunset.cms.worker.processing.contenthit.service.ContentHitFlushTransactionService;
import com.sunset.cms.worker.processing.contenthit.service.ContentHitStreamKeys;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.Duration;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import java.net.URI;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.data.redis.connection.stream.Consumer;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.connection.stream.StreamReadOptions;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 콘텐츠 조회수(히트) Redis Stream 소비 후 DB 적재 및 XACK
 * ({@value com.sunset.cms.worker.processing.contenthit.service.ContentHitStreamKeys#STREAM_KEY}).
 *
 * <p>{@link com.sunset.cms.worker.processing.contentdeploy.ContentDeployProcessor} 와 동일하게
 * 도메인 루트에 {@code *Processor} 명명을 둔다.</p>
 */
@Component
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
/**
 * ContentHitProcessor 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */
public class ContentHitProcessor {

    private static final int REFERRER_MAX_LEN = 255;
    private static final int USER_AGENT_MAX_LEN = 1024;
    private static final int MAX_READ_MAX = 5000;
    private static final int MAX_READ_FALLBACK = 500;
    private static final String UNKNOWN_VALUE = "UNKNOWN";
    private static final String UNKNOWN_REFERRER_BUCKET = UNKNOWN_VALUE;
    private static final ZoneId HIT_TIME_ZONE = ZoneId.of("Asia/Seoul");

    private final StringRedisTemplate stringRedisTemplate;
    private final ContentHitFlushTransactionService contentHitFlushTransactionService;
    private final MeterRegistry meterRegistry;
    @Value("${cms.worker.daemon.content-hit-flush.batch-size:1000}")
    private int maxRead;

    private String consumerName;
    private Timer flushCycleTimer;
    private final AtomicLong flushCycleMsGauge = new AtomicLong(0L);
    private final AtomicLong streamLagGauge = new AtomicLong(0L);
    private final AtomicLong upsertConflictRateBpsGauge = new AtomicLong(0L);
    private final AtomicLong dbLockWaitGauge = new AtomicLong(0L);

    /** {@link #ensureConsumerGroup()} 성공 후 매 틱 재호출하지 않는다. */
    private volatile boolean consumerGroupReady;

    @PostConstruct
    void initConsumerName() {
        consumerName = "worker-" + UUID.randomUUID();
        flushCycleTimer = Timer.builder("cms.content.hit.flush.cycle")
                .description("Content hit flush cycle time")
                .register(meterRegistry);
        Gauge.builder("cms.content.hit.flush.cycle.ms", flushCycleMsGauge, AtomicLong::get)
                .description("Last content hit flush cycle elapsed milliseconds")
                .register(meterRegistry);
        Gauge.builder("cms.content.hit.flush.batch.lag", streamLagGauge, AtomicLong::get)
                .description("Approximate Redis stream backlog size")
                .register(meterRegistry);
        Gauge.builder("cms.content.hit.flush.upsert.conflict.rate", upsertConflictRateBpsGauge,
                        v -> v.get() / 10000.0d)
                .description("Conflict rate of hit event upsert (0~1)")
                .register(meterRegistry);
        Gauge.builder("cms.content.hit.flush.db.lock.wait", dbLockWaitGauge, AtomicLong::get)
                .description("DB lock wait session count")
                .register(meterRegistry);
    }

    /**
     * 한 사이클: 신규 메시지 읽기 → DB 반영 → 성공 시 ACK.
     */
    public void runFlushCycle() {
        long startedNanos = System.nanoTime();
        try {
            ensureConsumerGroup();
            updateStreamLagGauge();
            List<MapRecord<String, Object, Object>> records = readNewMessages();
            if (records == null || records.isEmpty()) {
                updateDbLockWaitGauge();
                return;
            }
            List<ContentHitFlushedRow> rows = new ArrayList<>(records.size());
            List<MapRecord<String, Object, Object>> recordsToAckAfterDb = new ArrayList<>(records.size());
            for (MapRecord<String, Object, Object> rec : records) {
                ContentHitFlushedRow row = parseRecord(rec);
                if (row != null) {
                    rows.add(row);
                    recordsToAckAfterDb.add(rec);
                } else {
                    acknowledgeOne(rec);
                }
            }
            if (rows.isEmpty()) {
                updateDbLockWaitGauge();
                return;
            }
            int inserted;
            try {
                inserted = contentHitFlushTransactionService.persistBatchAndSummaries(rows);
            } catch (RuntimeException e) {
                log.error("[CONTENT-HIT-FLUSH] persist failed size={}", rows.size(), e);
                return;
            }
            acknowledgeAll(recordsToAckAfterDb);
            long conflicts = Math.max(rows.size() - inserted, 0);
            long conflictRateBps = rows.isEmpty() ? 0L : (conflicts * 10_000L) / rows.size();
            upsertConflictRateBpsGauge.set(conflictRateBps);
            updateDbLockWaitGauge();
            updateStreamLagGauge();
        } finally {
            long elapsedNanos = System.nanoTime() - startedNanos;
            flushCycleTimer.record(Duration.ofNanos(elapsedNanos));
            flushCycleMsGauge.set(Duration.ofNanos(elapsedNanos).toMillis());
        }
    }

    private void ensureConsumerGroup() {
        if (consumerGroupReady) {
            return;
        }
        synchronized (this) {
            if (consumerGroupReady) {
                return;
            }
            try {
                stringRedisTemplate.execute((RedisCallback<Void>) connection -> {
                    byte[] key = ContentHitStreamKeys.STREAM_KEY.getBytes(StandardCharsets.UTF_8);
                    connection.streamCommands()
                            .xGroupCreate(
                                    key,
                                    ContentHitStreamKeys.CONSUMER_GROUP,
                                    ReadOffset.from("0-0"),
                                    true);
                    return null;
                });
            } catch (RuntimeException e) {
                Throwable root = NestedExceptionUtils.getMostSpecificCause(e);
                String msg = root.getMessage() != null ? root.getMessage() : "";
                if (!msg.contains("BUSYGROUP")) {
                    throw e;
                }
            }
            consumerGroupReady = true;
        }
    }

    @SuppressWarnings("unchecked")
    private List<MapRecord<String, Object, Object>> readNewMessages() {
        int count = maxRead > 0 ? Math.min(maxRead, MAX_READ_MAX) : MAX_READ_FALLBACK;
        StreamReadOptions options = StreamReadOptions.empty().count(count);
        Consumer consumer = Consumer.from(ContentHitStreamKeys.CONSUMER_GROUP, consumerName);
        StreamOffset<String> offset = StreamOffset.create(ContentHitStreamKeys.STREAM_KEY, ReadOffset.from(">"));
        List<MapRecord<String, Object, Object>> list = stringRedisTemplate.opsForStream()
                .read(consumer, options, offset);
        return list != null ? list : Collections.emptyList();
    }

    private void acknowledgeAll(List<MapRecord<String, Object, Object>> records) {
        for (MapRecord<String, Object, Object> rec : records) {
            acknowledgeOne(rec);
        }
    }

    private void acknowledgeOne(MapRecord<String, Object, Object> rec) {
        try {
            stringRedisTemplate.opsForStream()
                    .acknowledge(ContentHitStreamKeys.STREAM_KEY, ContentHitStreamKeys.CONSUMER_GROUP, rec.getId());
        } catch (RuntimeException e) {
            log.warn("[CONTENT-HIT-FLUSH] ack failed id={}", rec.getId(), e);
        }
    }

    private ContentHitFlushedRow parseRecord(MapRecord<String, Object, Object> rec) {
        Map<Object, Object> v = rec.getValue();
        if (v == null) {
            return null;
        }
        try {
            long contentId = Long.parseLong(String.valueOf(v.getOrDefault("contentId", "0")));
            if (contentId <= 0L) {
                return null;
            }
            Instant occurredAt = Instant.parse(String.valueOf(v.getOrDefault("occurredAt", Instant.now().toString())));
            int hour = occurredAt.atZone(HIT_TIME_ZONE).getHour();
            String ref = normalizeReferrerDomain(v.get("referrer"));
            String ua = normalizeNullable(v.get("userAgent"), USER_AGENT_MAX_LEN);
            String source = String.valueOf(v.getOrDefault("source", UNKNOWN_VALUE));
            if (source.length() > 32) {
                source = source.substring(0, 32);
            }
            String msgId = rec.getId().getValue();
            if (msgId == null || msgId.isBlank()) {
                return null;
            }
            return new ContentHitFlushedRow(contentId, occurredAt, hour, ref, ua, source, msgId);
        } catch (RuntimeException e) {
            log.warn("[CONTENT-HIT-FLUSH] skip malformed record id={}", rec.getId(), e);
            return null;
        }
    }

    private void updateStreamLagGauge() {
        try {
            Long size = stringRedisTemplate.opsForStream().size(ContentHitStreamKeys.STREAM_KEY);
            streamLagGauge.set(size != null ? size : 0L);
        } catch (RuntimeException e) {
            log.debug("[CONTENT-HIT-FLUSH] stream lag probe failed", e);
        }
    }

    private void updateDbLockWaitGauge() {
        try {
            dbLockWaitGauge.set(contentHitFlushTransactionService.selectDbLockWaitCount());
        } catch (RuntimeException e) {
            log.debug("[CONTENT-HIT-FLUSH] db lock wait probe failed", e);
        }
    }

    private static String normalizeNullable(Object raw, int maxLen) {
        if (raw == null) {
            return null;
        }
        String v = String.valueOf(raw).trim();
        if (v.isEmpty() || "null".equalsIgnoreCase(v)) {
            return null;
        }
        return v.length() <= maxLen ? v : v.substring(0, maxLen);
    }

    private static String normalizeReferrerDomain(Object raw) {
        if (raw == null) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        String value = String.valueOf(raw).trim();
        if (value.isEmpty() || "null".equalsIgnoreCase(value)) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        String host = extractHost(value);
        if (host == null || host.isBlank()) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        String normalized = host.toLowerCase(Locale.ROOT);
        if (normalized.startsWith("www.")) {
            normalized = normalized.substring(4);
        }
        if (normalized.isBlank()) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        return normalized.length() <= REFERRER_MAX_LEN
                ? normalized
                : normalized.substring(0, REFERRER_MAX_LEN);
    }

    private static String extractHost(String input) {
        try {
            URI uri = URI.create(input);
            if (uri.getHost() != null) {
                return uri.getHost();
            }
        } catch (IllegalArgumentException ignored) {
            // fall through
        }
        try {
            URI uriWithScheme = URI.create("http://" + input);
            if (uriWithScheme.getHost() != null) {
                return uriWithScheme.getHost();
            }
        } catch (IllegalArgumentException ignored) {
            // fall through
        }
        return null;
    }
}
