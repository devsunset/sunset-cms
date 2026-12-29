package com.sunset.cms.author.site.cache.service;

import com.sunset.cms.author.site.cache.dto.response.PublishCacheFlushHistoryResponse;

import com.sunset.cms.author.site.cache.dto.request.PublishCacheFlushRequest;
import com.sunset.cms.author.site.cache.dto.request.PublishCacheFlushHistoryCreateRequest;
import com.sunset.cms.author.site.cache.dto.response.PublishCacheFlushResponse;
import com.sunset.cms.author.site.cache.dto.response.PublishCacheStatusResponse;
import com.sunset.cms.author.site.cache.dto.row.PublishCacheFlushHistoryRow;
import com.sunset.cms.author.site.cache.mapper.PublishCacheAdminMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/**
 * PublishCacheAdminService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PublishCacheAdminService {

    private static final String SCOPE_ALL = "ALL";
    private static final String SCOPE_CONTENT_ONLY = "CONTENT_ONLY";
    private static final String SCOPE_MODULES_ONLY = "MODULES_ONLY";
    private static final long FLUSH_RATE_LIMIT_MS = 60_000L;
    private static final String PUB_CACHE_PREFIX = "cms:pub:";
    private static final String CONTENT_KEY_PREFIX = PUB_CACHE_PREFIX + "content:";
    private static final String LIST_KEY_PREFIX = PUB_CACHE_PREFIX + "list:";
    private static final String MODULE_KEY_PREFIX = PUB_CACHE_PREFIX + "modules:";
    private static final String FLUSH_RATE_LIMIT_KEY = "cms:pub:flush:rate-limit";
    private static final int MAX_HISTORY_LIMIT = 200;
    private static final int DEFAULT_HISTORY_LIMIT = 50;

    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final PublishCacheAdminMapper publishCacheAdminMapper;
    private final AtomicLong lastFlushEpochMs = new AtomicLong(0L);

    public PublishCacheFlushResponse flush(PublishCacheFlushRequest request, UserPrincipal principal) {
        String scope = normalizeScope(request.scope());
        String reason = request.reason().trim();
        String actor = principal != null && principal.userId() != null ? principal.userId() : "unknown";
        long started = System.currentTimeMillis();
        boolean redisEnabled = false;
        long deletedKeys = 0L;
        boolean success = false;
        String errorMessage = null;
        try {
            enforceRateLimit();
            StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
            redisEnabled = template != null;
            if (!redisEnabled) {
                success = true;
                return new PublishCacheFlushResponse(
                        scope,
                        reason,
                        false,
                        0L,
                        System.currentTimeMillis() - started,
                        Boolean.TRUE.equals(request.prewarm()));
            }

            deletedKeys = deleteByScope(template, scope);
            long elapsed = System.currentTimeMillis() - started;
            success = true;
            log.info(
                    "[PUBLISH-CACHE-FLUSH] actor={} scope={} deletedKeys={} elapsedMs={} reason={} prewarmRequested={}",
                    actor,
                    scope,
                    deletedKeys,
                    elapsed,
                    request.reason(),
                    Boolean.TRUE.equals(request.prewarm()));
            return new PublishCacheFlushResponse(
                    scope,
                    reason,
                    true,
                    deletedKeys,
                    elapsed,
                    Boolean.TRUE.equals(request.prewarm()));
        } catch (RuntimeException e) {
            errorMessage = e.getMessage();
            throw e;
        } finally {
            long elapsed = System.currentTimeMillis() - started;
            recordHistory(new FlushHistoryCommand(
                    scope,
                    reason,
                    success,
                    deletedKeys,
                    elapsed,
                    redisEnabled,
                    actor,
                    errorMessage));
        }
    }

    public PublishCacheStatusResponse getStatus() {
        return new PublishCacheStatusResponse(stringRedisTemplateProvider.getIfAvailable() != null);
    }

    public List<PublishCacheFlushHistoryResponse> listHistory(Integer rawLimit) {
        int limit = DEFAULT_HISTORY_LIMIT;
        if (rawLimit != null && rawLimit > 0) {
            limit = Math.min(rawLimit, MAX_HISTORY_LIMIT);
        }
        List<PublishCacheFlushHistoryRow> rows = publishCacheAdminMapper.selectRecentFlushHistories(limit);
        return PublishCacheFlushHistoryResponse.fromList(rows != null ? rows : List.of());
    }

    private void enforceRateLimit() {
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template != null) {
            Boolean acquired = template
                    .opsForValue()
                    .setIfAbsent(FLUSH_RATE_LIMIT_KEY, "1", Duration.ofMillis(FLUSH_RATE_LIMIT_MS));
            if (!Boolean.TRUE.equals(acquired)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "캐시 무효화는 1분에 1회만 실행할 수 있습니다.");
            }
            return;
        }
        long now = System.currentTimeMillis();
        long prev = lastFlushEpochMs.get();
        if (now - prev < FLUSH_RATE_LIMIT_MS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "캐시 무효화는 1분에 1회만 실행할 수 있습니다.");
        }
        lastFlushEpochMs.set(now);
    }

    private static String normalizeScope(String rawScope) {
        if (rawScope == null || rawScope.isBlank()) {
            return SCOPE_ALL;
        }
        return rawScope.trim().toUpperCase();
    }

    private static long deleteByScope(StringRedisTemplate template, String scope) {
        List<String> patterns = new ArrayList<>();
        if (SCOPE_CONTENT_ONLY.equals(scope)) {
            patterns.add(CONTENT_KEY_PREFIX + "*");
            patterns.add(LIST_KEY_PREFIX + "*");
        } else if (SCOPE_MODULES_ONLY.equals(scope)) {
            patterns.add(MODULE_KEY_PREFIX + "*");
        } else {
            patterns.add(PUB_CACHE_PREFIX + "*");
        }

        long deleted = 0L;
        for (String pattern : patterns) {
            Set<String> keys = template.keys(pattern);
            if (keys == null || keys.isEmpty()) {
                continue;
            }
            Long count = template.delete(keys);
            deleted += count != null ? count : 0L;
        }
        return deleted;
    }

    private void recordHistory(FlushHistoryCommand command) {
        try {
            publishCacheAdminMapper.insertFlushHistory(
                    new PublishCacheFlushHistoryCreateRequest(
                            command.scope(),
                            command.reason(),
                            command.success(),
                            command.deletedKeys(),
                            command.elapsedMs(),
                            command.redisEnabled(),
                            command.requestedBy(),
                            command.sanitizedErrorMessage()));
        } catch (RuntimeException e) {
            log.warn("[PUBLISH-CACHE-FLUSH] failed to persist history: {}", e.getMessage());
        }
    }

    private record FlushHistoryCommand(
            String scope,
            String reason,
            boolean success,
            long deletedKeys,
            long elapsedMs,
            boolean redisEnabled,
            String requestedBy,
            String errorMessage) {
        private String sanitizedErrorMessage() {
            if (errorMessage == null) {
                return null;
            }
            return errorMessage.length() > 1000 ? errorMessage.substring(0, 1000) : errorMessage;
        }
    }
}

