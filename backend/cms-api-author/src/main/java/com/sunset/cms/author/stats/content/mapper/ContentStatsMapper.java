package com.sunset.cms.author.stats.content.mapper;

import com.sunset.cms.author.stats.content.dto.response.AdminContentTypeStatsRowResponse;
import com.sunset.cms.author.stats.content.dto.response.AdminContentTaxonomyHierarchyRowResponse;
import com.sunset.cms.author.stats.content.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stats.content.dto.response.AdminStatsLabelCountResponse;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentStatsMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentStatsMapper {

    long countContentsCreatedBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    long countContentsPublishedBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    long countPendingContentsCreatedBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    long countRejectedContentsCreatedBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsDailyCountResponse> listContentsCreatedDaily(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsDailyCountResponse> listContentsPublishedDaily(@Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountResponse> listContentStatusDistribution(
            @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminStatsLabelCountResponse> listWorkflowStatusDistribution(
            @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminContentTypeStatsRowResponse> listContentTypeRows(
            @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<AdminContentTaxonomyHierarchyRowResponse> listTaxonomyHierarchyRows(
            @Param("from") LocalDate from, @Param("to") LocalDate to);
}
