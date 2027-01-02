package com.sunset.cms.worker.processing.deploy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentInternalResponse;
import com.sunset.cms.worker.processing.deploy.dto.response.ApprovedDeployInternalResponse;
import com.sunset.cms.worker.processing.deploy.dto.response.ContentDeployInternalResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.worker.processing.deploy.mapper.ContentDeployMapper;
import com.sunset.cms.worker.processing.deploy.service.ContentElasticsearchIndexService;
import com.sunset.cms.worker.processing.seo.SeoArtifactProcessor;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * 배포 후처리(worker) 특성 테스트.
 *
 * <p>개편 전 현재 동작을 고정하는 특성(characterization) 테스트이다. 고정하는 규칙 요약:
 * 폴링 한 틱은 예약 도래 리비전 → 승인된 배포 요청 → 후처리 큐 → 사이트맵 재생성 순으로 돌고,
 * 후처리 큐는 발행 계열 이벤트에서 공개 캐시를 무효화한 뒤 ES 색인/삭제를 수행하며,
 * ES 실패 시 큐 행을 미처리로 남겨 재시도하고, 예약 발행은 SCHEDULED 리비전만 마스터에 반영하며,
 * 승인된 배포 요청은 유형(DEPLOY/CANCEL 계열)에 따라 발행/보관으로 전이하고 알 수 없는 유형은
 * FAILED로 표시한다. 활성 리비전 없는 발행은 DONE이 아니라 실패이고, 취소(ARCHIVED)는 ES에서 삭제하며,
 * 알 수 없는 후처리 이벤트는 경고·지표를 남기고 폐기한다.
 *
 * <p>트랜잭션 경계용 자기 주입(self)은 목으로 대체하므로 실제 트랜잭션 동작은 검증 대상이 아니다.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ContentDeployProcessorTest {

    @Mock
    private ContentDeployMapper contentDeployMapper;

    @Mock
    private CacheManager cacheManager;

    @Mock
    private Cache cache;

    @Mock
    private ContentElasticsearchIndexService elasticsearchIndexService;

    @Mock
    private SeoArtifactProcessor seoArtifactProcessor;

    @Mock
    private ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;

    @Mock
    private StringRedisTemplate stringRedisTemplate;

    @Mock
    private ObjectProvider<MeterRegistry> meterRegistryProvider;

    private final SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();

    @Mock
    private ContentDeployProcessor self;

    @Mock
    private ContentLifecycleProcessor lifecycleProcessor;

    private ContentDeployProcessor processor;

    @BeforeEach
    void setUp() {
        ContentDeployCacheSearchService cacheSearchService = new ContentDeployCacheSearchService(
                contentDeployMapper, cacheManager, elasticsearchIndexService,
                stringRedisTemplateProvider, meterRegistryProvider);
        processor = new ContentDeployProcessor(
                contentDeployMapper,
                seoArtifactProcessor,
                self,
                cacheSearchService,
                new ContentRevisionPublishSupport(contentDeployMapper, cacheSearchService),
                lifecycleProcessor,
                org.mockito.Mockito.mock(com.sunset.cms.worker.processing.cdn.CdnPurgeProcessor.class));
        when(meterRegistryProvider.getIfAvailable()).thenReturn(meterRegistry);
    }

    private void stubRedisAvailable() {
        when(stringRedisTemplateProvider.getIfAvailable()).thenReturn(stringRedisTemplate);
        when(stringRedisTemplate.keys(anyString())).thenReturn(Set.of());
    }

    private static ContentInternalResponse content(long id, String slug, String serviceStatus) {
        return new ContentInternalResponse(id, "제목", slug, Map.of(), "PUBLISHED", serviceStatus,
                "MERGED", "author1", null, 3L, 1, null, null, null, null, null, null, null,
                null, null, null);
    }

    private static ContentRevisionInternalResponse revision(long id, long contentId, String slug, String workflowStatus) {
        return new ContentRevisionInternalResponse(id, contentId, "제목", slug, Map.of(), 3L,
                workflowStatus, 1, null, null, null, null);
    }

    private static ContentDeployInternalResponse event(long id, long contentId, String eventType, Map<String, Object> payload) {
        return new ContentDeployInternalResponse(id, "CONTENT", contentId, eventType, payload, false);
    }

    // ------------------------------------------------------------------
    // 폴링 순서 / 예약 리비전 flush
    // ------------------------------------------------------------------

    @Test
    void pollingCycleRunsScheduledThenApprovedThenQueueThenSitemap() {
        when(contentDeployMapper.selectDueScheduledRevisions(anyInt())).thenReturn(List.of());
        when(contentDeployMapper.selectDueApprovedDeployRequestsForUpdate(anyInt())).thenReturn(List.of());

        processor.runDeployPollingCycle();

        InOrder order = inOrder(contentDeployMapper, self, seoArtifactProcessor);
        order.verify(contentDeployMapper).selectDueScheduledRevisions(anyInt());
        order.verify(contentDeployMapper).selectDueApprovedDeployRequestsForUpdate(anyInt());
        order.verify(self).consumeDeployQueueChunkTransactional(anyInt());
        order.verify(seoArtifactProcessor).rebuildSitemapOnly();
    }

    @Test
    void pollingCycleSwallowsSitemapFailure() {
        when(contentDeployMapper.selectDueScheduledRevisions(anyInt())).thenReturn(List.of());
        when(contentDeployMapper.selectDueApprovedDeployRequestsForUpdate(anyInt())).thenReturn(List.of());
        doThrow(new RuntimeException("sitemap down")).when(seoArtifactProcessor).rebuildSitemapOnly();

        assertThatCode(() -> processor.runDeployPollingCycle()).doesNotThrowAnyException();
    }

    @Test
    void flushDueScheduledRevisionsContinuesAfterOneFailure() {
        when(contentDeployMapper.selectDueScheduledRevisions(anyInt())).thenReturn(List.of(
                revision(1L, 5L, "first-post", "SCHEDULED"),
                revision(2L, 6L, "second-post", "SCHEDULED")));
        doThrow(new RuntimeException("boom")).when(self).mergeAndPublishOneScheduledRevision(1L);

        processor.flushDueScheduledRevisions();

        verify(self).mergeAndPublishOneScheduledRevision(1L);
        verify(self).mergeAndPublishOneScheduledRevision(2L);
    }

    // ------------------------------------------------------------------
    // 예약 발행 판정
    // ------------------------------------------------------------------

    @Test
    void mergeScheduledRevisionPublishesMasterAndEnqueuesEvent() {
        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "hello-world", "SCHEDULED"));
        when(contentDeployMapper.selectById(5L)).thenReturn(content(5L, "hello-world", "PUBLISHED"));
        when(cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT)).thenReturn(cache);

        processor.mergeAndPublishOneScheduledRevision(9L);

        verify(contentDeployMapper).updateMasterFromRevision(
                5L, "제목", "hello-world", Map.of(), 3L, "PUBLISHED", null);
        verify(contentDeployMapper).updateRevisionWorkflow(9L, "MERGED", null);
        verify(contentDeployMapper).setActiveRevisionId(5L, null);
        verify(contentDeployMapper).insert(
                eq("CONTENT"), eq(5L), eq("CONTENT_PUBLISHED_SCHEDULED"), anyMap());
        verify(cache).evict("hello-world");
    }

    @Test
    void mergeNonScheduledRevisionDoesNothing() {
        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "hello-world", "MERGED"));

        processor.mergeAndPublishOneScheduledRevision(9L);

        verify(contentDeployMapper, never()).updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any());
        verify(contentDeployMapper, never()).insert(anyString(), anyLong(), anyString(), anyMap());
    }

    @Test
    void mergeScheduledRevisionWithBlankOrReservedSlugIsRejected() {
        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "  ", "SCHEDULED"));
        assertThatThrownBy(() -> processor.mergeAndPublishOneScheduledRevision(9L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode())
                                .isEqualTo(ErrorCode.CONTENT_SLUG_REQUIRED));

        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "admin", "SCHEDULED"));
        assertThatThrownBy(() -> processor.mergeAndPublishOneScheduledRevision(9L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode())
                                .isEqualTo(ErrorCode.CONTENT_SLUG_INVALID));

        verify(contentDeployMapper, never()).updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any());
    }

    // ------------------------------------------------------------------
    // 승인된 배포 요청 반영
    // ------------------------------------------------------------------

    @Test
    void approvedDeployRequestPublishesActiveRevisionAndMarksDone() {
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "DEPLOY", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of(5L));
        when(contentDeployMapper.selectActiveRevisionIdByContentId(5L)).thenReturn(9L);
        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "hello-world", "APPROVED"));
        when(contentDeployMapper.updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any())).thenReturn(1);

        processor.processOneApprovedDeployRequest(request);

        verify(contentDeployMapper).markDeployRequestProcessing(10L);
        verify(contentDeployMapper).updateMasterFromRevision(
                5L, "제목", "hello-world", Map.of(), 3L, "PUBLISHED", null);
        verify(contentDeployMapper).updateRevisionWorkflow(9L, "MERGED", null);
        verify(contentDeployMapper).insert(eq("CONTENT"), eq(5L), eq("CONTENT_PUBLISHED"), anyMap());
        verify(contentDeployMapper).markDeployRequestDone(10L);
        verify(contentDeployMapper, never()).markDeployRequestFailed(anyLong());
    }

    @Test
    void approvedDeployRequestWithoutActiveRevisionFailsInsteadOfDone() {
        // 수정 고정: 활성 리비전이 없으면 발행되지 않은 것이므로 DONE이 아니라 실패(예외→롤백→FAILED)여야 한다.
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "SCHEDULE_DEPLOY", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of(5L));
        when(contentDeployMapper.selectActiveRevisionIdByContentId(5L)).thenReturn(null);

        assertThatThrownBy(() -> processor.processOneApprovedDeployRequest(request))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("no active revision");

        verify(contentDeployMapper, never()).updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any());
        verify(contentDeployMapper, never()).markDeployRequestDone(anyLong());
    }

    @Test
    void approvedDeployRequestWithNoItemsFailsInsteadOfDone() {
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "DEPLOY", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of());

        assertThatThrownBy(() -> processor.processOneApprovedDeployRequest(request))
                .isInstanceOf(IllegalStateException.class);

        verify(contentDeployMapper, never()).markDeployRequestDone(anyLong());
    }

    @Test
    void approvedDeployRequestPartiallyUnpublishableFailsWholeRequest() {
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "DEPLOY", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of(5L, 6L));
        when(contentDeployMapper.selectActiveRevisionIdByContentId(5L)).thenReturn(9L);
        when(contentDeployMapper.selectRevisionByIdForUpdate(9L))
                .thenReturn(revision(9L, 5L, "hello-world", "APPROVED"));
        when(contentDeployMapper.selectActiveRevisionIdByContentId(6L)).thenReturn(null);

        assertThatThrownBy(() -> processor.processOneApprovedDeployRequest(request))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("6");

        verify(contentDeployMapper, never()).markDeployRequestDone(anyLong());
    }

    @Test
    void approvedCancelRequestArchivesContentAndMarksDone() {
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "CANCEL", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of(5L));

        processor.processOneApprovedDeployRequest(request);

        verify(contentDeployMapper).updateContentServiceStatus(5L, "ARCHIVED");
        verify(contentDeployMapper).insert(eq("CONTENT"), eq(5L), eq("CONTENT_ARCHIVED"), anyMap());
        verify(contentDeployMapper).markDeployRequestDone(10L);
    }

    @Test
    void unknownDeployRequestTypeMarksFailed() {
        ApprovedDeployInternalResponse request = new ApprovedDeployInternalResponse(10L, "SOMETHING_ELSE", "author1", null);
        when(contentDeployMapper.selectDeployRequestItemContentIds(10L)).thenReturn(List.of(5L));

        processor.processOneApprovedDeployRequest(request);

        verify(contentDeployMapper).markDeployRequestFailed(10L);
        verify(contentDeployMapper, never()).markDeployRequestDone(anyLong());
    }

    @Test
    void approvedChunkFailureMarksRequestFailedAndContinues() {
        ApprovedDeployInternalResponse failing = new ApprovedDeployInternalResponse(10L, "DEPLOY", "author1", null);
        ApprovedDeployInternalResponse next = new ApprovedDeployInternalResponse(11L, "DEPLOY", "author1", null);
        when(contentDeployMapper.selectDueApprovedDeployRequestsForUpdate(anyInt()))
                .thenReturn(List.of(failing, next));
        doThrow(new RuntimeException("boom")).when(self).processOneApprovedDeployRequest(failing);

        processor.consumeApprovedDeployRequestsChunk();

        verify(contentDeployMapper).markDeployRequestFailed(10L);
        verify(self).processOneApprovedDeployRequest(next);
    }

    // ------------------------------------------------------------------
    // 후처리 큐: 캐시 무효화 / ES 색인 / 재시도
    // ------------------------------------------------------------------

    @Test
    void queueChunkWithNonPositiveSizeDoesNothing() {
        processor.consumeDeployQueueChunkTransactional(0);

        verifyNoInteractions(contentDeployMapper, elasticsearchIndexService);
    }

    @Test
    void publishedEventEvictsPublicCacheIndexesAndMarksProcessed() {
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(1L, 5L, "CONTENT_PUBLISHED",
                Map.of("contentId", 5L, "slug", "hello-world"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        ContentInternalResponse published = content(5L, "hello-world", "PUBLISHED");
        when(contentDeployMapper.selectById(5L)).thenReturn(published);
        when(elasticsearchIndexService.buildContentDocument(ContentResponse.from(published))).thenReturn(Map.of("title", "제목"));

        processor.consumeDeployQueueChunkTransactional(50);

        verify(stringRedisTemplate).delete("cms:pub:content:slug:hello-world");
        verify(stringRedisTemplate).keys("cms:pub:content:path:*");
        verify(stringRedisTemplate).keys("cms:pub:list:pathPrefix:*");
        verify(stringRedisTemplate).keys("cms:pub:modules:top:*");
        verify(elasticsearchIndexService).indexContent(5L, Map.of("title", "제목"));
        verify(contentDeployMapper).markProcessed(1L);
    }

    @Test
    void publishedEventEsFailureLeavesRowUnprocessedForRetry() {
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(1L, 5L, "CONTENT_PUBLISHED",
                Map.of("contentId", 5L, "slug", "hello-world"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        ContentInternalResponse published = content(5L, "hello-world", "PUBLISHED");
        when(contentDeployMapper.selectById(5L)).thenReturn(published);
        when(elasticsearchIndexService.buildContentDocument(ContentResponse.from(published))).thenReturn(Map.of());
        doThrow(new RuntimeException("es down")).when(elasticsearchIndexService)
                .indexContent(eq(5L), anyMap());

        processor.consumeDeployQueueChunkTransactional(50);

        // 캐시 무효화는 ES보다 먼저 수행되므로 실패해도 이미 무효화되어 있다(특성 고정).
        verify(stringRedisTemplate).delete("cms:pub:content:slug:hello-world");
        verify(contentDeployMapper, never()).markProcessed(anyLong());
    }

    @Test
    void deletedEventDeletesFromEsEvictsSlugCacheAndMarksProcessed() {
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(2L, 7L, "CONTENT_DELETED",
                Map.of("contentId", 7L, "slug", "gone-post"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        when(cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT)).thenReturn(cache);

        processor.consumeDeployQueueChunkTransactional(50);

        verify(elasticsearchIndexService).deleteContent(7L);
        verify(cache).evict("gone-post");
        verify(contentDeployMapper).markProcessed(2L);
    }

    @Test
    void archivedEventDeletesFromEsInsteadOfReindexing() {
        // 수정 고정: 발행 취소(ARCHIVED)는 재색인이 아니라 검색 색인에서 제거해야 한다.
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(3L, 5L, "CONTENT_ARCHIVED",
                Map.of("contentId", 5L, "slug", "hello-world"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        when(cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT)).thenReturn(cache);

        processor.consumeDeployQueueChunkTransactional(50);

        verify(elasticsearchIndexService).deleteContent(5L);
        verify(elasticsearchIndexService, never()).indexContent(anyLong(), anyMap());
        verify(contentDeployMapper).markProcessed(3L);
    }

    @Test
    void publishedEventForArchivedContentDeletesStaleEsDoc() {
        // 발행 이벤트 처리 시점에 이미 취소된 콘텐츠는 색인하지 않고 남은 문서를 제거한다.
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(6L, 5L, "CONTENT_PUBLISHED",
                Map.of("contentId", 5L, "slug", "hello-world"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        when(contentDeployMapper.selectById(5L)).thenReturn(content(5L, "hello-world", "ARCHIVED"));

        processor.consumeDeployQueueChunkTransactional(50);

        verify(elasticsearchIndexService).deleteContent(5L);
        verify(elasticsearchIndexService, never()).indexContent(anyLong(), anyMap());
        verify(contentDeployMapper).markProcessed(6L);
    }

    @Test
    void unknownEventTypeIsDiscardedWithMetricRecorded() {
        // 수정 고정: 알 수 없는 이벤트는 조용히 버리지 않고 지표에 남긴 뒤 폐기한다(경고 로그 동반).
        ContentDeployInternalResponse row = event(4L, 5L, "SOME_FUTURE_EVENT", Map.of("contentId", 5L));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));

        processor.consumeDeployQueueChunkTransactional(50);

        verifyNoInteractions(elasticsearchIndexService, stringRedisTemplateProvider);
        verify(contentDeployMapper).markProcessed(4L);
        assertThat(meterRegistry.counter(
                        "cms.content.deploy.unknown.event", "event_type", "SOME_FUTURE_EVENT").count())
                .isEqualTo(1.0);
    }

    @Test
    void publishedEventForMissingContentIsMarkedProcessed() {
        stubRedisAvailable();
        ContentDeployInternalResponse row = event(5L, 999L, "CONTENT_PUBLISHED",
                Map.of("contentId", 999L, "slug", "missing-post"));
        when(contentDeployMapper.selectUnprocessedForUpdate(50)).thenReturn(List.of(row));
        when(contentDeployMapper.selectById(999L)).thenReturn(null);

        processor.consumeDeployQueueChunkTransactional(50);

        verify(elasticsearchIndexService, never()).indexContent(anyLong(), anyMap());
        // 콘텐츠가 사라졌어도 색인에 남은 문서는 제거한다.
        verify(elasticsearchIndexService).deleteContent(999L);
        verify(contentDeployMapper).markProcessed(5L);
    }
}
