package com.sunset.cms.author.home.dashboard.mapper;

import com.sunset.cms.author.asset.asset.dto.response.AssetFacetItemInternalResponse;

import com.sunset.cms.author.home.dashboard.dto.response.DashboardDailyCountInternalResponse;

import com.sunset.cms.author.asset.asset.dto.response.AssetFacetItemResponse;
import com.sunset.cms.author.home.dashboard.dto.response.DashboardDailyCountResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusCountInternalResponse;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * DashboardMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface DashboardMapper {

    List<DashboardDailyCountInternalResponse> selectContentCreatedDailyCounts(
            @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<DashboardDailyCountInternalResponse> selectAssetRegisteredDailyCounts(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);
    
    List<DashboardDailyCountInternalResponse> selectContentViewedDailyCounts(
            @Param("from") LocalDate from, @Param("to") LocalDate to);
    
    long countDashboardContentTemplatesAll();
    
    long countDashboardContentTemplatesByStatus(@Param("status") String status);
    
    long countDashboardContentsWithTemplate();
    
    long countDashboardTaxonomyGroupsAll();
    
    long countDashboardTaxonomyGroupsEnabled();
    
    long countDashboardTaxonomyNodesAll();
    
    long countDashboardContentsMappedToTaxonomy();

    long countDashboardContentAll();

    long countDashboardContentByServiceStatus(@Param("serviceStatus") String serviceStatus);

    long countDashboardContentByWorkflowStatus(@Param("workflowStatus") String workflowStatus);

    long countDashboardContentPendingApprovals();

    long countDashboardUsersAll();

    long countDashboardUsersByAccountStatus(@Param("accountStatus") String accountStatus);

    long countDashboardUsersByRoleId(@Param("roleId") String roleId);

    List<DeployStatusCountInternalResponse> selectDashboardDeployQueueStatusCounts();

    long countDashboardMyDeployRequests(@Param("userId") String userId);

    long countDashboardInboxUnread(@Param("userId") String userId);

    /** 비 최고관리자 자산 스코프용 기본 저장소 코드(자산 API와 동일 규칙). */
    String selectDashboardAssetGroupCodeForUser(@Param("userId") String userId);

    long countDashboardAssets(@Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    List<AssetFacetItemInternalResponse> selectDashboardFacetApproval(
            @Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    List<AssetFacetItemInternalResponse> selectDashboardFacetFileType(
            @Param("superAdmin") boolean superAdmin, @Param("assetGroupCode") String assetGroupCode);

    List<AssetFacetItemInternalResponse> selectDashboardFacetMimeTopN(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("limit") int limit);
    
    List<AssetFacetItemInternalResponse> selectDashboardFacetFileExtensionTopN(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("limit") int limit);

    long countDashboardAssetsUploadedBetween(
            @Param("superAdmin") boolean superAdmin,
            @Param("assetGroupCode") String assetGroupCode,
            @Param("from") LocalDate from,
            @Param("toExclusive") LocalDate toExclusive);
}
