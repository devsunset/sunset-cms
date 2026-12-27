package com.sunset.cms.worker.processing.contenthitrollup.mapper;

import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentHitRollupMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentHitRollupMapper {

    /** 대상 날짜 구간의 시간대 요약을 재계산한다. */
    int rebuildHourSummaryForDates(@Param("dates") List<LocalDate> dates);

    /** 대상 날짜 구간의 referrer 요약(Top-N + OTHER)을 재계산한다. */
    int rebuildReferrerSummaryForDates(@Param("dates") List<LocalDate> dates, @Param("topN") int topN);

    /** 대상 날짜 구간의 user-agent 요약(Top-N + OTHER)을 재계산한다. */
    int rebuildUserAgentSummaryForDates(@Param("dates") List<LocalDate> dates, @Param("topN") int topN);
}
