package com.sunset.cms.worker.processing.hit.mapper;

import com.sunset.cms.worker.processing.hit.dto.response.ContentHitFlushedInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentHitFlushMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentHitFlushMapper {

    /** 벌크 insert + 일(day) summary upsert를 한 번에 수행한다. */
    int insertBatchAndUpsert(@Param("rows") java.util.List<ContentHitFlushedInternalResponse> rows);

    /** PostgreSQL 현재 DB 세션 중 lock wait 수를 조회한다. */
    Long selectDbLockWaitCount();
}
