package com.sunset.cms.author.stat.content.usage.mapper;

import com.sunset.cms.author.stat.content.usage.dto.response.AdminContentUsageTopContentInternalResponse;

import com.sunset.cms.author.stat.content.usage.dto.response.AdminStatsLabelCountInternalResponse;

import com.sunset.cms.author.stat.content.usage.dto.response.AdminStatsDailyCountInternalResponse;

import com.sunset.cms.author.stat.content.usage.dto.response.AdminContentUsageTopContentResponse;
import com.sunset.cms.author.stat.content.usage.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stat.content.usage.dto.response.AdminStatsLabelCountResponse;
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

    List<AdminStatsDailyCountInternalResponse> selectViewsDaily(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectTopReferrers(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectTopDevices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectMobileViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectTemplateViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectTaxonomyGroupViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectTaxonomyPathViews(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminContentUsageTopContentInternalResponse> selectTopContents(
            @Param("from") LocalDate from, @Param("to") LocalDate to);
}
