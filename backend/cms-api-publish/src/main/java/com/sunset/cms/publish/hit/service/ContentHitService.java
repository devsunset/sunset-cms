package com.sunset.cms.publish.hit.service;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.config.CmsRedisProperties;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import com.sunset.cms.publish.hit.dto.request.ContentHitEventInsertInternalRequest;
import com.sunset.cms.publish.hit.dto.request.ContentHitRecordRequest;
import com.sunset.cms.publish.hit.mapper.ContentHitEventMapper;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.connection.stream.StreamRecords;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/**
 * 콘텐츠 조회수(히트) 기록 서비스.
 * 클라이언트 비콘 입력 검증, Redis Stream/DB 직접 적재 분기, 요약 upsert를 한 곳에서 처리한다.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ContentHitService {

    private static final String SOURCE_CLIENT_BEACON = "CLIENT_BEACON";
    private static final String STREAM_KEY = "cms:stats:content-view";
    private static final int REFERRER_MAX_LEN = 255;
    private static final int USER_AGENT_MAX_LEN = 1024;
    private static final String UNKNOWN_REFERRER_BUCKET = "UNKNOWN";
    private static final ZoneId HIT_TIME_ZONE = ZoneId.of("Asia/Seoul");

    private final PublishMapper publishMapper;
    private final CmsRedisProperties cmsRedisProperties;
    private final ContentHitEventMapper contentHitEventMapper;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    @Value("${cms.publish.hits.stream-retention.min-seconds:3600}")
    private long streamRetentionMinSeconds;
    @Value("${cms.publish.hits.stream-retention.maxlen:200000}")
    private long streamRetentionMaxLen;

    public void recordClientHit(ContentHitRecordRequest request) {
        long contentId = request.contentId();
        long n = publishMapper.countPublishedByContentId(contentId);
        if (n == 0L) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        ContentHitEventInsertInternalRequest params = buildParams(contentId, request.referrer(), request.userAgent());
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (cmsRedisProperties.isEnabled() && template != null) {
            publishToStream(template, params);
            return;
        }
        insertDirect(params);
    }

    private ContentHitEventInsertInternalRequest buildParams(long contentId, String referrerRaw, String userAgentRaw) {
        Instant occurredAt = Instant.now();
        int hourUtc = occurredAt.atZone(HIT_TIME_ZONE).getHour();
        return ContentHitEventInsertInternalRequest.builder()
                .contentId(contentId)
                .occurredAt(occurredAt)
                .hourOfDay(hourUtc)
                .referrerNormalized(normalizeReferrer(referrerRaw))
                .userAgent(normalizeUserAgent(userAgentRaw))
                .source(SOURCE_CLIENT_BEACON)
                .streamMsgId(null)
                .build();
    }

    private void publishToStream(StringRedisTemplate stringRedisTemplate, ContentHitEventInsertInternalRequest params) {
        try {
            Map<String, String> body = new LinkedHashMap<>();
            body.put("contentId", Long.toString(params.contentId()));
            body.put("occurredAt", params.occurredAt().toString());
            body.put("hourOfDay", Integer.toString(params.hourOfDay()));
            body.put("source", params.source());
            if (params.referrerNormalized() != null) {
                body.put("referrer", params.referrerNormalized());
            }
            if (params.userAgent() != null) {
                body.put("userAgent", params.userAgent());
            }
            stringRedisTemplate.opsForStream().add(StreamRecords.string(body).withStreamKey(STREAM_KEY));
            applyStreamRetentionPolicy(stringRedisTemplate);
        } catch (RuntimeException e) {
            // 수집 실패가 Publish 응답을 깨지 않도록 예외를 흡수한다.
            log.warn("content hit stream add failed contentId={}", params.contentId(), e);
        }
    }

    private void applyStreamRetentionPolicy(StringRedisTemplate stringRedisTemplate) {
        if (streamRetentionMinSeconds <= 0L && streamRetentionMaxLen <= 0L) {
            return;
        }
        stringRedisTemplate.execute((RedisCallback<Void>) connection -> {
            byte[] streamKey = STREAM_KEY.getBytes(StandardCharsets.UTF_8);
            if (streamRetentionMinSeconds > 0L) {
                long minEpochMillis = Math.max(0L, Instant.now().minusSeconds(streamRetentionMinSeconds).toEpochMilli());
                byte[] minId = (minEpochMillis + "-0").getBytes(StandardCharsets.UTF_8);
                connection.execute("XTRIM",
                        streamKey,
                        "MINID".getBytes(StandardCharsets.UTF_8),
                        "~".getBytes(StandardCharsets.UTF_8),
                        minId);
            }
            if (streamRetentionMaxLen > 0L) {
                byte[] maxLen = Long.toString(streamRetentionMaxLen).getBytes(StandardCharsets.UTF_8);
                connection.execute("XTRIM",
                        streamKey,
                        "MAXLEN".getBytes(StandardCharsets.UTF_8),
                        "~".getBytes(StandardCharsets.UTF_8),
                        maxLen);
            }
            return null;
        });
    }

    private void insertDirect(ContentHitEventInsertInternalRequest params) {
        try {
            contentHitEventMapper.insertOneAndUpsert(params);
        } catch (RuntimeException e) {
            log.warn("content hit direct insert failed contentId={}", params.contentId(), e);
        }
    }

    private static String normalizeReferrer(String raw) {
        if (raw == null) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        String t = raw.trim();
        if (t.isEmpty() || "null".equalsIgnoreCase(t)) {
            return UNKNOWN_REFERRER_BUCKET;
        }
        String host = extractHost(t);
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

    private static String normalizeUserAgent(String raw) {
        if (raw == null) {
            return null;
        }
        String t = raw.trim();
        if (t.isEmpty() || "null".equalsIgnoreCase(t)) {
            return null;
        }
        return t.length() <= USER_AGENT_MAX_LEN ? t : t.substring(0, USER_AGENT_MAX_LEN);
    }
}
