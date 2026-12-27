package com.sunset.cms.worker.processing.geocitation.mapper;

import java.time.OffsetDateTime;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * GEO 인용 추적 worker 매퍼. 테이블은 author Flyway V4가 만든다
 * (worker는 마이그레이션을 실행하지 않는다).
 */
@Mapper
public interface GeoCitationWorkerMapper {

    /** 활성 인용 질의 행. */
    record ActiveQueryRow(long id, String engine, String queryText, Long contentId) {
    }

    List<ActiveQueryRow> selectActiveQueries();

    void insertCitationRecord(
            @Param("queryId") Long queryId,
            @Param("engine") String engine,
            @Param("queryText") String queryText,
            @Param("contentId") Long contentId,
            @Param("cited") boolean cited,
            @Param("citedUrl") String citedUrl,
            @Param("checkedAt") OffsetDateTime checkedAt,
            @Param("note") String note);
}
