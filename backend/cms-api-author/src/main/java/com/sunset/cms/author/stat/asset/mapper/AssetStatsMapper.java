package com.sunset.cms.author.stat.asset.mapper;

import com.sunset.cms.author.stat.asset.dto.response.AdminAssetMimeStatsInternalResponse;

import com.sunset.cms.author.stat.asset.dto.response.AdminStatsLabelCountInternalResponse;

import com.sunset.cms.author.stat.asset.dto.response.AdminStatsDailyCountInternalResponse;

import com.sunset.cms.author.stat.asset.dto.response.AdminAssetMimeStatsResponse;
import com.sunset.cms.author.stat.asset.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stat.asset.dto.response.AdminStatsLabelCountResponse;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * AssetStatsMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface AssetStatsMapper {

    long countAssetsUploadedBetween(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    long countAssetsTrashedBetween(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    long countActiveAssets(@Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    long sumAssetFileSizeBytes(@Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    long countImageAssets(@Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    List<AdminStatsDailyCountInternalResponse> selectAssetsUploadedDaily(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    List<AdminStatsDailyCountInternalResponse> selectAssetsTrashedDaily(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectAssetMimeDistribution(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectContentTemplateUsageDistribution(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    List<AdminStatsLabelCountInternalResponse> selectContentTaxonomyGroupUsageDistribution(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    List<AdminAssetMimeStatsInternalResponse> selectAssetMimeRows(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);
}
