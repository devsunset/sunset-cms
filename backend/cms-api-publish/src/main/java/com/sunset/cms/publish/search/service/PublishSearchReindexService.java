package com.sunset.cms.publish.search.service;

import com.sunset.cms.publish.search.dto.response.PublishSearchReindexHistoryResponse;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import com.sunset.cms.publish.search.dto.request.PublishSearchReindexHistoryCreateRequest;
import com.sunset.cms.publish.search.dto.response.PublishSearchReindexResponse;
import com.sunset.cms.publish.search.dto.row.PublishSearchReindexHistoryRow;
import com.sunset.cms.publish.search.mapper.PublishSearchAdminMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
/**
 * PublishSearchReindexService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class PublishSearchReindexService {

    private static final int DEFAULT_BATCH_SIZE = 500;
    private static final int MAX_HISTORY_LIMIT = 200;

    private final PublishMapper publishMapper;
    private final PublishSearchAdminMapper publishSearchAdminMapper;
    private final ElasticsearchIndexService elasticsearchIndexService;

    @Value("${elasticsearch.reindex.batch-size:500}")
    private int configuredBatchSize;

    @Transactional
    public PublishSearchReindexResponse reindexAllPublished(boolean recreateIndex, String requestedBy) {
        long startedAt = System.currentTimeMillis();
        int batchSize = resolveBatchSize(configuredBatchSize);
        long totalPublished = publishMapper.countAllPublished();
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
                List<ContentResponse> batch = ContentResponse.fromList(publishMapper.selectAllPublished(offset, batchSize));
                int batchCount = batch == null ? 0 : batch.size();
                hasNext = batchCount >= batchSize && batchCount > 0;
                offset += batchCount;
                indexBatch(batch, counter);
            }
            success = counter.failedCount == 0;
        } catch (RuntimeException ex) {
            errorMessage = ex.getMessage();
            log.warn("publish search reindex failed", ex);
            throw ex;
        } finally {
            long elapsedMs = System.currentTimeMillis() - startedAt;
            publishSearchAdminMapper.insertReindexHistory(new PublishSearchReindexHistoryCreateRequest(
                    recreateIndex,
                    success,
                    totalPublished,
                    counter.indexedCount,
                    counter.failedCount,
                    elapsedMs,
                    requestedBy,
                    errorMessage));
        }
        return new PublishSearchReindexResponse(
                totalPublished,
                counter.indexedCount,
                counter.failedCount,
                batchSize,
                recreateIndex,
                System.currentTimeMillis() - startedAt);
    }

    @Transactional(readOnly = true)
    public List<PublishSearchReindexHistoryResponse> listHistory(int limit) {
        int normalizedLimit = normalizeHistoryLimit(limit);
        return PublishSearchReindexHistoryResponse.fromList(publishSearchAdminMapper.selectRecentReindexHistories(normalizedLimit));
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
            log.warn("publish search reindex failed: contentId={}", content.id(), ex);
        }
    }

    private static int resolveBatchSize(int rawBatchSize) {
        if (rawBatchSize <= 0 || rawBatchSize > 2000) {
            return DEFAULT_BATCH_SIZE;
        }
        return rawBatchSize;
    }

    private static int normalizeHistoryLimit(int limit) {
        if (limit <= 0) {
            return 50;
        }
        if (limit > MAX_HISTORY_LIMIT) {
            return MAX_HISTORY_LIMIT;
        }
        return limit;
    }

    private static final class ReindexCounter {
        private long indexedCount;
        private long failedCount;
    }
}
