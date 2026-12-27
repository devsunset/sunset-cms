package com.sunset.cms.worker.processing.contenthit.service;

import com.sunset.cms.worker.processing.contenthit.dto.params.ContentHitFlushedRow;
import com.sunset.cms.worker.processing.contenthit.mapper.ContentHitFlushMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stream 플러시 DB 반영(단일 트랜잭션).
 */
@Service
@RequiredArgsConstructor
/**
 * ContentHitFlushTransactionService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentHitFlushTransactionService {

    private final ContentHitFlushMapper contentHitFlushMapper;

    @Transactional
    public int persistBatchAndSummaries(List<ContentHitFlushedRow> rows) {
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
