package com.sunset.cms.publish.search.service;

import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * 기동 시 발행 콘텐츠가 검색 색인에 있는지 확인하고, 누락이 있으면 자동 색인한다.
 *
 * <p>기본 콘텐츠처럼 DB 시드로 들어간 발행 콘텐츠는 발행 이벤트를 거치지 않아
 * 색인에 없을 수 있다. DB 발행 수보다 색인 문서 수가 적으면 전체 재색인(upsert)으로
 * 채운다. Elasticsearch가 아직 준비되지 않았으면 잠시 재시도하고, 그래도 실패하면
 * 기동을 막지 않고 경고만 남긴다(검색 관리에서 수동 재색인 가능).</p>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SearchIndexStartupService implements ApplicationRunner {

    private final PublishMapper publishMapper;
    private final ElasticsearchIndexService elasticsearchIndexService;
    private final PublishSearchReindexService publishSearchReindexService;

    @Value("${elasticsearch.startup-index.enabled:true}")
    private boolean enabled;

    @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}")
    private String searchEngine;

    @Value("${elasticsearch.startup-index.max-attempts:10}")
    private int maxAttempts;

    @Value("${elasticsearch.startup-index.retry-interval-ms:2000}")
    private long retryIntervalMs;

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || "postgres".equalsIgnoreCase(searchEngine)
                || "postgresql".equalsIgnoreCase(searchEngine)) {
            // PostgreSQL 검색 설치는 색인이 필요 없다.
            return;
        }
        int attempts = Math.max(1, maxAttempts);
        for (int attempt = 1; attempt <= attempts; attempt++) {
            try {
                indexMissingPublishedContent();
                return;
            } catch (RuntimeException ex) {
                if (attempt == attempts) {
                    log.warn("Startup search indexing skipped after {} attempts: {}",
                            attempts, ex.getMessage());
                    return;
                }
                log.info("Startup search indexing not ready (attempt {}/{}): {}",
                        attempt, attempts, ex.getMessage());
                sleepBeforeRetry();
            }
        }
    }

    /** DB 발행 수보다 색인이 적을 때만 재색인한다. 테스트에서 직접 호출한다. */
    void indexMissingPublishedContent() {
        long publishedCount = publishMapper.countAllPublished();
        if (publishedCount == 0) {
            return;
        }
        long indexedCount = elasticsearchIndexService.countPublishedDocuments();
        long legacyCount = elasticsearchIndexService.countLegacyBodyDocuments();
        if (legacyCount > 0) {
            log.info("Startup search reindex legacy body documents: legacy={}", legacyCount);
            publishSearchReindexService.reindexAllPublished(false, "startup");
            return;
        }
        // 색인 수가 더 많아도(삭제된 콘텐츠의 잔존 문서) 누락이 가려질 수
        // 있으므로 정확히 같을 때만 준비 완료로 본다. 다르면 upsert 재색인으로
        // 누락을 채운다(잔존 문서는 검색 관리의 인덱스 재생성으로 정리).
        if (indexedCount == publishedCount) {
            log.info("Startup search index ready: published={}, indexed={}",
                    publishedCount, indexedCount);
            return;
        }
        log.info("Startup search indexing count mismatch: published={}, indexed={}",
                publishedCount, indexedCount);
        publishSearchReindexService.reindexAllPublished(false, "startup");
    }

    private void sleepBeforeRetry() {
        try {
            Thread.sleep(Math.max(0L, retryIntervalMs));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }
}
