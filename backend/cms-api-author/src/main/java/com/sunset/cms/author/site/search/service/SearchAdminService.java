package com.sunset.cms.author.site.search.service;

import com.sunset.cms.author.site.search.dto.response.SearchReindexHistoryResponse;

import com.sunset.cms.author.site.search.dto.request.SearchReindexHistoryCreateRequest;
import com.sunset.cms.author.site.search.dto.response.SearchReindexRunResponse;
import com.sunset.cms.author.site.search.dto.response.SearchReindexHistoryInternalResponse;
import com.sunset.cms.author.site.search.mapper.SearchAdminMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class SearchAdminService {

    private static final int DEFAULT_BATCH_SIZE = 500;
    private static final int MAX_HISTORY_LIMIT = 200;
    private static final int DEFAULT_HISTORY_LIMIT = 50;

    private final SearchAdminMapper searchAdminMapper;
    private final ElasticsearchIndexService elasticsearchIndexService;

    @Value("${elasticsearch.reindex.batch-size:500}")
    private int configuredBatchSize;

    @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}")
    private String searchEngine;

    public SearchReindexRunResponse reindexAllPublished(boolean recreateIndex, String requestedBy) {
        if (isPostgresEngine()) {
            throw new com.sunset.cms.common.exception.BusinessException(
                    com.sunset.cms.common.exception.ErrorCode.INVALID_INPUT,
                    "PostgreSQL 검색으로 설치되어 재색인이 필요 없습니다. "
                            + "Elasticsearch를 쓰려면 설치 설정에서 검색 엔진을 바꾸세요.");
        }
        long startedAt = System.currentTimeMillis();
        int batchSize = resolveBatchSize(configuredBatchSize);
        long totalPublished = searchAdminMapper.countPublishedContents();
        ReindexCounter counter = new ReindexCounter();
        boolean success = false;
        String errorMessage = null;

        try {
            if (recreateIndex) {
                elasticsearchIndexService.recreateContentIndex();
            }
            int offset = 0;
            boolean hasNext = true;
            while (hasNext) {
                List<ContentResponse> batch = ContentResponse.fromList(searchAdminMapper.selectPublishedContentsForReindex(offset, batchSize));
                int batchCount = batch == null ? 0 : batch.size();
                hasNext = batchCount >= batchSize && batchCount > 0;
                offset += batchCount;
                indexBatch(batch, counter);
            }
            success = counter.failedCount == 0;
        } catch (RuntimeException ex) {
            errorMessage = ex.getMessage();
            log.warn("author search reindex failed", ex);
            throw ex;
        } finally {
            long elapsedMs = System.currentTimeMillis() - startedAt;
            searchAdminMapper.insertReindexHistory(new SearchReindexHistoryCreateRequest(
                    recreateIndex,
                    success,
                    totalPublished,
                    counter.indexedCount,
                    counter.failedCount,
                    elapsedMs,
                    requestedBy,
                    truncateError(errorMessage)));
        }

        return new SearchReindexRunResponse(
                totalPublished,
                counter.indexedCount,
                counter.failedCount,
                batchSize,
                recreateIndex,
                System.currentTimeMillis() - startedAt);
    }

    public List<SearchReindexHistoryResponse> listHistory(Integer rawLimit) {
        int limit = DEFAULT_HISTORY_LIMIT;
        if (rawLimit != null && rawLimit > 0) {
            limit = Math.min(rawLimit, MAX_HISTORY_LIMIT);
        }
        List<SearchReindexHistoryInternalResponse> rows = searchAdminMapper.selectRecentReindexHistories(limit);
        return SearchReindexHistoryResponse.fromList(rows != null ? rows : List.of());
    }

    private void indexBatch(List<ContentResponse> batch, ReindexCounter counter) {
        if (batch == null || batch.isEmpty()) {
            return;
        }
        for (ContentResponse content : batch) {
            if (content == null || content.id() == null) {
                counter.failedCount++;
            } else {
                indexSingle(content, counter);
            }
        }
    }

    private void indexSingle(ContentResponse content, ReindexCounter counter) {
        try {
            elasticsearchIndexService.indexContent(
                    content.id(),
                    elasticsearchIndexService.buildContentDocument(content));
            counter.indexedCount++;
        } catch (RuntimeException ex) {
            counter.failedCount++;
            log.warn("author search reindex failed: contentId={}", content.id(), ex);
        }
    }

    private static int resolveBatchSize(int rawBatchSize) {
        if (rawBatchSize <= 0 || rawBatchSize > 2000) {
            return DEFAULT_BATCH_SIZE;
        }
        return rawBatchSize;
    }

    private static String truncateError(String errorMessage) {
        if (errorMessage == null) {
            return null;
        }
        return errorMessage.length() > 1000 ? errorMessage.substring(0, 1000) : errorMessage;
    }

    private static final class ReindexCounter {
        private long indexedCount;
        private long failedCount;
    }

    private boolean isPostgresEngine() {
        return "postgres".equalsIgnoreCase(searchEngine)
                || "postgresql".equalsIgnoreCase(searchEngine);
    }
}
