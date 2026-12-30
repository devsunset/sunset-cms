package com.sunset.cms.worker.processing.hit.service;

import com.sunset.cms.worker.processing.hit.dto.response.ContentHitFlushedInternalResponse;
import com.sunset.cms.worker.processing.hit.mapper.ContentHitFlushMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stream 플러시 DB 반영(단일 트랜잭션).
 */
@Service
@RequiredArgsConstructor
public class ContentHitFlushTransactionService {

    private final ContentHitFlushMapper contentHitFlushMapper;

    @Transactional
    public int persistBatchAndSummaries(List<ContentHitFlushedInternalResponse> rows) {
        if (rows == null || rows.isEmpty()) {
            return 0;
        }
        return contentHitFlushMapper.insertBatchAndUpsert(rows);
    }

    @Transactional(readOnly = true)
    public long selectDbLockWaitCount() {
        Long n = contentHitFlushMapper.selectDbLockWaitCount();
        return n != null ? n : 0L;
    }
}
