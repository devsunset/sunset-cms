package com.sunset.cms.author.stat.contentusage.mapper;

import com.sunset.cms.author.stat.contentusage.dto.row.AdminContentUsageTopContentRow;

import com.sunset.cms.author.stat.contentusage.dto.row.AdminStatsLabelCountRow;

import com.sunset.cms.author.stat.contentusage.dto.row.AdminStatsDailyCountRow;

import com.sunset.cms.author.stat.contentusage.dto.response.AdminContentUsageTopContentResponse;
import com.sunset.cms.author.stat.contentusage.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stat.contentusage.dto.response.AdminStatsLabelCountResponse;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentUsageStatsMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentUsageStatsMapper {

    long sumViewsBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    long countViewedContentsBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    Long maxDailyViewsBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsDailyCountRow> selectViewsDaily(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectTopReferrers(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectTopDevices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectMobileViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectTemplateViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectTaxonomyGroupViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountRow> selectTaxonomyPathViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminContentUsageTopContentRow> selectTopContents(
            @Param("from") LocalDate from, @Param("to") LocalDate to);
}
