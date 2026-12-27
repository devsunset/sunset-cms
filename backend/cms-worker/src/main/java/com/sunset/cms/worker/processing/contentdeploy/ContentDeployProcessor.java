package com.sunset.cms.worker.processing.contentdeploy;

import com.sunset.cms.worker.processing.contentdeploy.dto.response.ContentResponse;
import com.sunset.cms.worker.processing.contentdeploy.dto.row.ApprovedDeployRow;
import com.sunset.cms.worker.processing.contentdeploy.dto.row.ContentDeployRecord;
import com.sunset.cms.worker.processing.contentdeploy.dto.row.ContentRevisionRow;
import com.sunset.cms.system.common.exception.BusinessException;
import com.sunset.cms.system.common.exception.ErrorCode;
import com.sunset.cms.system.common.util.ContentSlug;
import com.sunset.cms.system.config.RedisCacheConfig;
import com.sunset.cms.worker.processing.contentdeploy.mapper.ContentDeployMapper;
import com.sunset.cms.worker.processing.contentdeploy.service.ContentElasticsearchIndexService;
import com.sunset.cms.worker.processing.seoartifact.SeoArtifactProcessor;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.ArrayList;
import java.util.Set;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 콘텐츠 발행 후처리 파이프라인 단일 진입점.
 *
 * <p><b>{@link #runDeployPollingCycle()} 한 번 호출 시 처리 순서</b></p>
 * <ol>
 *   <li>예약 시각이 지난 {@code SCHEDULED} 리비전을 마스터에 반영
 *       ({@link #flushDueScheduledRevisions()}, {@link #mergeAndPublishOneScheduledRevision(Long)})</li>
 *   <li>결재 승인된 {@code cms_deploy_request} 건을 반영(발행 또는 취소): {@link #consumeApprovedDeployRequestsChunk()}</li>
 *   <li>발행 후처리 이벤트 큐 미처리 행을 락으로 읽어 Elasticsearch, 캐시 반영
 *       ({@link #consumeDeployQueueChunk()}, {@link #consumeDeployQueueChunkTransactional(int)})</li>
 * </ol>
 *
 * <p><b>트랜잭션</b>: 스프링 Lazy 자기 주입 빈(self)으로
 * {@link #mergeAndPublishOneScheduledRevision(Long)},
 * {@link #processOneApprovedDeployRequest(ApprovedDeployRow)},
 * {@link #consumeDeployQueueChunkTransactional(int)} 에만 DB 트랜잭션 경계가 적용된다.
 * {@link #runDeployPollingCycle()} 전체는 한 트랜잭션으로 묶이지 않는다.</p>
 *
 * <p><b>Elasticsearch</b>: 색인, 삭제 실패 시 해당 큐 행은 {@code processed = false} 로 남겨 다음 폴링에서 재시도한다.</p>
 */
@Service
@Slf4j
/**
 * ContentDeployProcessor 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */
public class ContentDeployProcessor {

    private static final String EVENT_CONTENT_DELETED = "CONTENT_DELETED";
    private static final String EVENT_CONTENT_PUBLISHED = "CONTENT_PUBLISHED";
    private static final String EVENT_CONTENT_PUBLISHED_SCHEDULED = "CONTENT_PUBLISHED_SCHEDULED";
    private static final String EVENT_CONTENT_ARCHIVED = "CONTENT_ARCHIVED";
    private static final String EVENT_CONTENT_SEARCH_INDEX_UPSERT = "CONTENT_SEARCH_INDEX_UPSERT";

    private static final String SERVICE_PUBLISHED = "PUBLISHED";
    private static final String SERVICE_ARCHIVED = "ARCHIVED";
    private static final String CONTENT_DEPLOY_SUBJECT_TYPE = "CONTENT";
    private static final String PAYLOAD_KEY_CONTENT_ID = "contentId";
    private static final String PAYLOAD_KEY_SLUG = "slug";
    private static final String WORKFLOW_SCHEDULED = "SCHEDULED";
    private static final String WORKFLOW_MERGED = "MERGED";
    private static final String PUB_CACHE_PREFIX = "cms:pub:";
    private static final String PUB_CACHE_CONTENT_SLUG_PREFIX = PUB_CACHE_PREFIX + "content:slug:";
    private static final Set<String> PUBLISH_CACHE_EVICT_EVENT_TYPES = Set.of(
            EVENT_CONTENT_DELETED,
            EVENT_CONTENT_PUBLISHED,
            EVENT_CONTENT_PUBLISHED_SCHEDULED,
            EVENT_CONTENT_ARCHIVED,
            EVENT_CONTENT_SEARCH_INDEX_UPSERT);

    @Value("${cms.worker.daemon.content-deploy.batch-size:50}")
    private int maxRowsPerChunk;

    @Value("${cms.worker.daemon.content-deploy.due-revision-chunk-size:50}")
    private int maxDueRevisionsPerRun;

    @Value("${cms.worker.daemon.content-deploy.approved-deploy-request-chunk-size:20}")
    private int maxApprovedDeployRequestsPerRun;

    private final ContentDeployMapper contentDeployMapper;
    private final CacheManager cacheManager;
    private final ContentElasticsearchIndexService elasticsearchIndexService;
    private final SeoArtifactProcessor seoArtifactProcessor;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final ObjectProvider<MeterRegistry> meterRegistryProvider;
    private final ContentDeployProcessor self;

    public ContentDeployProcessor(
            ContentDeployMapper contentDeployMapper,
            CacheManager cacheManager,
            ContentElasticsearchIndexService elasticsearchIndexService,
            SeoArtifactProcessor seoArtifactProcessor,
            ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider,
            ObjectProvider<MeterRegistry> meterRegistryProvider,
            @Lazy ContentDeployProcessor self) {
        this.contentDeployMapper = contentDeployMapper;
        this.cacheManager = cacheManager;
        this.elasticsearchIndexService = elasticsearchIndexService;
        this.seoArtifactProcessor = seoArtifactProcessor;
        this.stringRedisTemplateProvider = stringRedisTemplateProvider;
        this.meterRegistryProvider = meterRegistryProvider;
        this.self = self;
    }

    // -------------------------------------------------------------------------
    // 1) Quartz 한 틱 - 전체 순서
    // -------------------------------------------------------------------------

    /**
     * 스케줄러(Quartz)가 호출하는 한 번의 처리.
     * (1) 예약 도래 리비전 반영 → (2) 승인된 발행 요청 반영 → (3) 발행 후처리 큐 청크 소비.
     * 단계마다 커밋 경계가 다를 수 있다.
     */
    public void runDeployPollingCycle() {
        flushDueScheduledRevisions();
        consumeApprovedDeployRequestsChunk();
        consumeDeployQueueChunk();
        try {
            seoArtifactProcessor.rebuildSitemapOnly();
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] sitemap rebuild skipped: {}", e.getMessage());
        }
    }

    // -------------------------------------------------------------------------
    // 2) 예약 발행 - 도래한 SCHEDULED 리비전만 마스터에 반영
    // -------------------------------------------------------------------------

    /**
     * 도래한 예약 리비전 목록을 조회한 뒤, 건마다 {@link #mergeAndPublishOneScheduledRevision(Long)} 를 호출한다.
     * 건별 예외는 로그만 남기고 다음 행으로 진행한다.
     */
    public void flushDueScheduledRevisions() {
        List<ContentRevisionRow> due = contentDeployMapper.findDueScheduledRevisions(maxDueRevisionsPerRun);
        List<ContentRevisionRow> safeDue = due != null ? due : List.of();
        for (ContentRevisionRow row : safeDue) {
            if (row == null || row.id() == null) {
                continue;
            }
            try {
                self.mergeAndPublishOneScheduledRevision(row.id());
            } catch (BusinessException e) {
                log.warn("[CONTENT-DEPLOY] Scheduled publish business failure (revisionId={}): {}", row.id(), e.getMessage());
            } catch (RuntimeException e) {
                log.warn("[CONTENT-DEPLOY] Scheduled publish runtime failure (revisionId={}): {}", row.id(), e.getMessage());
            }
        }
    }

    /**
     * 리비전 행을 {@code FOR UPDATE} 로 잠근 뒤, 즉시 발행과 동일하게 마스터에 머지하고 예약 발행 후처리 이벤트를 남긴다.
     *
     * @param revisionId 대상 리비전 ID
     */
    @Transactional
    public void mergeAndPublishOneScheduledRevision(Long revisionId) {
        ContentRevisionRow locked = contentDeployMapper.findRevisionByIdForUpdate(revisionId);
        if (locked == null || !WORKFLOW_SCHEDULED.equals(locked.workflowStatus())) {
            return;
        }
        validateSlugForScheduledPublish(locked.slug());
        applyRevisionMergeToMaster(locked, null, SERVICE_PUBLISHED, EVENT_CONTENT_PUBLISHED_SCHEDULED);
        ContentResponse published = contentDeployMapper.findById(locked.contentId());
        if (published == null) {
            log.warn("[CONTENT-DEPLOY] Scheduled publish: content missing after merge (contentId={})", locked.contentId());
        }
    }

    // -------------------------------------------------------------------------
    // 3) 결재 승인 발행 요청 - cms_deploy_request 마스터 반영 및 발행 후처리 이벤트 적재
    // -------------------------------------------------------------------------

    /**
     * 승인 완료 및 예약 시각 도래 건만 {@code FOR UPDATE SKIP LOCKED} 로 가져와 건별 처리한다.
     * 실패 시 해당 요청만 {@code FAILED} 로 표시하고 다음 행으로 진행한다.
     */
    public void consumeApprovedDeployRequestsChunk() {
        List<ApprovedDeployRow> due =
                contentDeployMapper.findDueApprovedDeployRequestsForUpdate(maxApprovedDeployRequestsPerRun);
        List<ApprovedDeployRow> safe = due != null ? due : List.of();
        for (ApprovedDeployRow row : safe) {
            if (row == null || row.id() == null || row.id() <= 0) {
                continue;
            }
            try {
                self.processOneApprovedDeployRequest(row);
            } catch (RuntimeException e) {
                log.warn("[CONTENT-DEPLOY] Approved deploy request failed: id={}", row.id(), e);
                try {
                    contentDeployMapper.markDeployRequestFailed(row.id());
                } catch (RuntimeException ignored) {
                    log.warn("[CONTENT-DEPLOY] markDeployRequestFailed failed: id={}", row.id(), ignored);
                }
            }
        }
    }

    /**
     * 결재 승인된 발행 요청 한 건을 처리한다(발행 또는 취소 후 상태 갱신).
     */
    @Transactional
    protected void processOneApprovedDeployRequest(ApprovedDeployRow req) {
        contentDeployMapper.markDeployRequestProcessing(req.id());
        List<Long> contentIds =
                Objects.requireNonNullElse(contentDeployMapper.selectDeployRequestItemContentIds(req.id()), List.of());

        String type = req.requestType() != null ? req.requestType().trim().toUpperCase() : "";
        if ("CANCEL".equals(type) || "SCHEDULE_CANCEL".equals(type)) {
            processCancelFromDeployRequest(req.id(), contentIds, req.requestedBy());
            contentDeployMapper.markDeployRequestDone(req.id());
            return;
        }
        if ("DEPLOY".equals(type) || "SCHEDULE_DEPLOY".equals(type)) {
            processDeployFromDeployRequest(req.id(), contentIds, req.requestedBy());
            contentDeployMapper.markDeployRequestDone(req.id());
            return;
        }
        log.warn("[CONTENT-DEPLOY] Unknown deploy request type, mark failed: id={} type={}", req.id(), type);
        contentDeployMapper.markDeployRequestFailed(req.id());
    }

    /**
     * 승인된 발행 요청 반영. 대상이 비었거나, 활성 리비전이 없거나, 리비전이 사라진 콘텐츠가 하나라도 있으면
     * 요청 전체를 실패로 처리한다(예외 → 트랜잭션 롤백 후 호출자가 FAILED 표시).
     * 일부만 발행하고 DONE으로 끝내면 운영자가 미발행을 성공으로 오인하기 때문이다.
     */
    private void processDeployFromDeployRequest(long deployRequestId, List<Long> contentIds, String requestedBy) {
        if (contentIds.isEmpty()) {
            throw new IllegalStateException(
                    "Deploy request has no items: requestId=" + deployRequestId);
        }
        List<Long> unpublishable = new ArrayList<>();
        for (Long contentId : contentIds) {
            if (contentId == null || contentId <= 0) {
                unpublishable.add(contentId);
                continue;
            }
            Long revisionId = contentDeployMapper.findActiveRevisionIdByContentId(contentId);
            if (revisionId == null || revisionId <= 0) {
                log.warn(
                        "[CONTENT-DEPLOY] deploy from request has no active revision: requestId={} contentId={}",
                        deployRequestId,
                        contentId);
                unpublishable.add(contentId);
                continue;
            }
            ContentRevisionRow rev = contentDeployMapper.findRevisionByIdForUpdate(revisionId);
            if (rev == null || !contentId.equals(rev.contentId())) {
                log.warn(
                        "[CONTENT-DEPLOY] deploy from request revision missing/mismatched: requestId={} contentId={} revisionId={}",
                        deployRequestId,
                        contentId,
                        revisionId);
                unpublishable.add(contentId);
                continue;
            }
            contentDeployMapper.updateMasterFromRevision(
                    contentId,
                    rev.title(),
                    rev.slug(),
                    rev.metadata(),
                    rev.contentTypeId(),
                    SERVICE_PUBLISHED
            );
            contentDeployMapper.updateRevisionWorkflow(revisionId, WORKFLOW_MERGED, null);
            contentDeployMapper.insertApprovalLog(
                    contentId,
                    revisionId,
                    "DEPLOY_REQUEST_PUBLISH",
                    rev.workflowStatus(),
                    WORKFLOW_MERGED,
                    "deploy_request_id=" + deployRequestId,
                    requestedBy
            );
            contentDeployMapper.setActiveRevisionId(contentId, null);
            contentDeployMapper.insert(
                    CONTENT_DEPLOY_SUBJECT_TYPE,
                    contentId,
                    EVENT_CONTENT_PUBLISHED,
                    Map.of(PAYLOAD_KEY_CONTENT_ID, contentId));
        }
        if (!unpublishable.isEmpty()) {
            throw new IllegalStateException(
                    "Deploy request has unpublishable contents (no active revision): requestId="
                            + deployRequestId + " contentIds=" + unpublishable);
        }
    }

    private void processCancelFromDeployRequest(long deployRequestId, List<Long> contentIds, String requestedBy) {
        if (contentIds.isEmpty()) {
            throw new IllegalStateException(
                    "Cancel request has no items: requestId=" + deployRequestId);
        }
        for (Long contentId : contentIds) {
            if (contentId == null || contentId <= 0) {
                throw new IllegalStateException(
                        "Cancel request has invalid contentId: requestId=" + deployRequestId
                                + " contentId=" + contentId);
            }
            contentDeployMapper.updateContentServiceStatus(contentId, SERVICE_ARCHIVED);
            contentDeployMapper.insertApprovalLog(
                    contentId,
                    null,
                    "DEPLOY_REQUEST_CANCEL",
                    null,
                    null,
                    "deploy_request_id=" + deployRequestId,
                    requestedBy
            );
            contentDeployMapper.insert(
                    CONTENT_DEPLOY_SUBJECT_TYPE,
                    contentId,
                    EVENT_CONTENT_ARCHIVED,
                    Map.of(PAYLOAD_KEY_CONTENT_ID, contentId));
        }
    }

    // -------------------------------------------------------------------------
    // 4) 발행 후처리 큐 - 미처리 이벤트 청크
    // -------------------------------------------------------------------------

    /**
     * 설정된 청크 크기로 {@link #consumeDeployQueueChunkTransactional(int)} 를 호출한다.
     */
    public void consumeDeployQueueChunk() {
        self.consumeDeployQueueChunkTransactional(maxRowsPerChunk);
    }

    /**
     * 락으로 잡은 미처리 행마다 부수 효과(Elasticsearch, 캐시)를 적용하고, 성공한 행만 {@code processed} 처리한다.
     *
     * @param maxRowsPerRun 1 이하이면 조기 반환
     */
    @Transactional
    public void consumeDeployQueueChunkTransactional(int maxRowsPerRun) {
        if (maxRowsPerRun <= 0) {
            return;
        }
        List<ContentDeployRecord> rows = contentDeployMapper.findUnprocessedForUpdate(maxRowsPerRun);
        List<ContentDeployRecord> safeRows = rows != null ? rows : List.of();
        int marked = 0;
        int deferred = 0;
        int skippedId = 0;
        for (ContentDeployRecord row : safeRows) {
            if (row == null || row.id() == null) {
                skippedId++;
                log.warn("[CONTENT-DEPLOY] Skip deploy row without id");
                continue;
            }
            boolean sideEffectOk = dispatchDeployEventByType(row);
            if (sideEffectOk) {
                contentDeployMapper.markProcessed(row.id());
                marked++;
            } else {
                log.warn("[CONTENT-DEPLOY] Leave event unprocessed for retry: id={}", row.id());
                deferred++;
            }
        }
        if (marked > 0 || deferred > 0 || skippedId > 0) {
            log.info("[CONTENT-DEPLOY] Deploy batch: markedProcessed={}, deferredRetry={}, skippedNoId={}",
                    marked, deferred, skippedId);
        }
    }

    /**
     * 이벤트 유형별 Elasticsearch, 캐시 후처리.
     * 발행 취소/보관({@code CONTENT_ARCHIVED})과 삭제는 검색 색인에서 제거한다(재색인하면 취소된 콘텐츠가 남는다).
     * 알 수 없는 유형은 재시도해도 처리할 수 없으므로 경고 로그와 지표({@code cms.content.deploy.unknown.event})를
     * 남긴 뒤 폐기한다({@code true}).
     *
     * @return Elasticsearch 동기화가 필요한 경우 성공 시만 {@code true}(실패 시 큐 행 유지)
     */
    protected boolean dispatchDeployEventByType(ContentDeployRecord row) {
        String eventType = row.eventType();
        log.debug("[CONTENT-DEPLOY] Processing: id={}, type={}, subjectType={}, subjectId={}",
                row.id(), eventType, row.aggregateType(), row.aggregateId());
        if (PUBLISH_CACHE_EVICT_EVENT_TYPES.contains(eventType)) {
            evictPublishPublicCache(row);
        }

        if (EVENT_CONTENT_DELETED.equals(eventType) || EVENT_CONTENT_ARCHIVED.equals(eventType)) {
            return handleContentRemovedEvent(row);
        }
        if (EVENT_CONTENT_PUBLISHED.equals(eventType)
                || EVENT_CONTENT_PUBLISHED_SCHEDULED.equals(eventType)
                || EVENT_CONTENT_SEARCH_INDEX_UPSERT.equals(eventType)) {
            return reindexContentForSearch(row.aggregateId());
        }
        log.warn("[CONTENT-DEPLOY] Unknown deploy event type discarded: id={}, type={}, subjectType={}, subjectId={}",
                row.id(), eventType, row.aggregateType(), row.aggregateId());
        recordUnknownEventMetric(eventType);
        return true;
    }

    private boolean handleContentRemovedEvent(ContentDeployRecord row) {
        boolean esOk = true;
        Long contentId = row.aggregateId();
        if (contentId != null) {
            try {
                elasticsearchIndexService.deleteContent(contentId);
            } catch (BusinessException e) {
                esOk = false;
                log.warn("[CONTENT-DEPLOY] ES delete business failure (contentId={}): {}", contentId, e.getMessage());
            } catch (RuntimeException e) {
                esOk = false;
                log.warn("[CONTENT-DEPLOY] ES delete runtime failure (contentId={}): {}", contentId, e.getMessage());
            }
        }
        Map<String, Object> payload = row.payload() != null ? row.payload() : Map.of();
        Object slug = payload.get("slug");
        if (slug != null && !slug.toString().isBlank()) {
            var cache = cacheManager.getCache(RedisCacheConfig.CACHE_CONTENT);
            if (cache != null) {
                cache.evict(slug.toString());
                log.debug("[CONTENT-DEPLOY] Evicted publish cache by slug={}", slug);
            }
        }
        return esOk;
    }

    private boolean reindexContentForSearch(Long contentId) {
        if (contentId == null) {
            return true;
        }
        ContentResponse content = contentDeployMapper.findById(contentId);
        if (content == null || !SERVICE_PUBLISHED.equals(content.serviceStatus())) {
            // 발행 이벤트가 도착하기 전에 취소/삭제된 경우 등: 색인에 남은 문서를 제거한다.
            log.warn("[CONTENT-DEPLOY] Remove ES doc instead of indexing: contentId={} serviceStatus={}",
                    contentId, content != null ? content.serviceStatus() : null);
            return deleteFromSearch(contentId);
        }
        try {
            var doc = elasticsearchIndexService.buildContentDocument(content);
            elasticsearchIndexService.indexContent(contentId, doc);
            return true;
        } catch (BusinessException e) {
            log.warn("[CONTENT-DEPLOY] ES index business failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] ES index runtime failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        }
    }

    private boolean deleteFromSearch(Long contentId) {
        try {
            elasticsearchIndexService.deleteContent(contentId);
            return true;
        } catch (BusinessException e) {
            log.warn("[CONTENT-DEPLOY] ES delete business failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] ES delete runtime failure (contentId={}): {}", contentId, e.getMessage());
            return false;
        }
    }

    private void recordUnknownEventMetric(String eventType) {
        MeterRegistry registry = meterRegistryProvider != null
                ? meterRegistryProvider.getIfAvailable() : null;
        if (registry == null) {
            return;
        }
        String tag = eventType != null && !eventType.isBlank() ? eventType.trim() : "null";
        if (tag.length() > 64) {
            tag = tag.substring(0, 64);
        }
        registry.counter("cms.content.deploy.unknown.event", "event_type", tag).increment();
    }

    private void applyRevisionMergeToMaster(
            ContentRevisionRow revision,
            String actorUserId,
            String serviceStatus,
            String deployEventType) {
        Long contentId = revision.contentId();
        Long revisionId = revision.id();
        contentDeployMapper.updateMasterFromRevision(
                contentId,
                revision.title(),
                revision.slug(),
                revision.metadata(),
                revision.contentTypeId(),
                serviceStatus);
        contentDeployMapper.updateRevisionWorkflow(revisionId, WORKFLOW_MERGED, null);
        contentDeployMapper.insertApprovalLog(contentId, revisionId, "APPROVE", revision.workflowStatus(), WORKFLOW_MERGED, null, actorUserId);
        contentDeployMapper.setActiveRevisionId(contentId, null);

        Map<String, Object> payload = new HashMap<>();
        payload.put(PAYLOAD_KEY_CONTENT_ID, contentId);
        payload.put("title", revision.title());
        payload.put("slug", revision.slug());
        payload.put("status", serviceStatus);
        contentDeployMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, contentId, deployEventType, payload);
        evictPublishCacheEntryForSlug(revision.slug());
    }

    private static void validateSlugForScheduledPublish(String slug) {
        String s = slug != null ? slug.trim() : null;
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_REQUIRED);
        }
        String normalized = ContentSlug.normalize(s);
        if (normalized == null || !ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
    }

    private void evictPublishCacheEntryForSlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return;
        }
        Cache cache = cacheManager.getCache(RedisCacheConfig.CACHE_CONTENT);
        if (cache != null) {
            cache.evict(slug);
        }
    }

    private void evictPublishPublicCache(ContentDeployRecord row) {
        String slug = resolveSlugForEvent(row);
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template == null) {
            return;
        }
        if (slug != null && !slug.isBlank()) {
            template.delete(PUB_CACHE_CONTENT_SLUG_PREFIX + slug);
        }
        deleteByPattern(template, PUB_CACHE_PREFIX + "content:path:*");
        deleteByPattern(template, PUB_CACHE_PREFIX + "list:pathPrefix:*");
        deleteByPattern(template, PUB_CACHE_PREFIX + "modules:top:*");
    }

    private String resolveSlugForEvent(ContentDeployRecord row) {
        Map<String, Object> payload = row.payload() != null ? row.payload() : Map.of();
        Object payloadSlug = payload.get(PAYLOAD_KEY_SLUG);
        if (payloadSlug != null && !payloadSlug.toString().isBlank()) {
            return payloadSlug.toString().trim();
        }
        Long contentId = row.aggregateId();
        if (contentId == null) {
            return null;
        }
        ContentResponse content = contentDeployMapper.findById(contentId);
        if (content == null || content.slug() == null || content.slug().isBlank()) {
            return null;
        }
        return content.slug().trim();
    }

    private static void deleteByPattern(StringRedisTemplate template, String pattern) {
        Set<String> keys = template.keys(pattern);
        if (keys == null || keys.isEmpty()) {
            return;
        }
        template.delete(keys);
    }

    // -------------------------------------------------------------------------
    // 5) 외부에서 큐 적재, 조회 (모니터링, 향후 API)
    // -------------------------------------------------------------------------

    /**
     * 발행 후처리 이벤트 큐에 한 건 적재한다.
     */
    @Transactional
    public void enqueueDeployEventRecord(String aggregateType, Long aggregateId,
                                         String eventType, Map<String, Object> payload) {
        contentDeployMapper.insert(aggregateType, aggregateId, eventType, payload);
    }

    /**
     * 모니터링용: 미처리 발행 후처리 이벤트 목록(락 없음).
     */
    public List<ContentDeployRecord> listPendingDeployEventsForMonitoring(int limit) {
        List<ContentDeployRecord> list = contentDeployMapper.findUnprocessed(limit);
        return list != null ? list : List.of();
    }

    /**
     * 미처리 발행 후처리 이벤트를 {@code FOR UPDATE SKIP LOCKED} 로 조회한다.
     */
    public List<ContentDeployRecord> listPendingDeployEventsLocked(int limit) {
        List<ContentDeployRecord> list = contentDeployMapper.findUnprocessedForUpdate(limit);
        return list != null ? list : List.of();
    }
}
