package com.sunset.cms.author.stat.content.mapper;

import com.sunset.cms.author.stat.content.dto.response.ContentHitDailyStatInternalResponse;

import com.sunset.cms.author.stat.content.dto.response.ContentHitDailyStatResponse;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentHitStatsMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentHitStatsMapper {

    long countRawBetween(
            @Param("contentId") long contentId,
            @Param("startInclusive") Instant startInclusive,
            @Param("endExclusive") Instant endExclusive);

    List<ContentHitDailyStatInternalResponse> selectDaySummaryBetween(
            @Param("contentId") long contentId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);
}
