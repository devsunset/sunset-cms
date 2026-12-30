package com.sunset.cms.author.system.group.mapper;

import com.sunset.cms.author.system.group.dto.request.TenantGroupInsertInternalRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchInternalRequest;
import com.sunset.cms.author.system.group.dto.response.TenantGroupCandidateInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupMemberInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionCatalogInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupInternalResponse;
import com.sunset.cms.author.system.group.dto.response.UserGroupMembershipInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * TenantGroupMapper 인터페이스.
 *
 * 그룹(테넌트)은 공통 코드 {@code TENANT_GROUP} 루트 항목이 실체이고,
 * 자산 저장소용 {@code ASSET_TENANT_GROUP} 동일 코드 항목과 쌍을 이룬다.
 * 이 매퍼는 두 항목을 함께 조회·동기화하는 데이터 접근 계약이다.
 */
@Mapper
public interface TenantGroupMapper {

    long countGroups(
            @Param("enabled") Boolean enabled,
            @Param("searchText") String searchText);

    List<TenantGroupInternalResponse> selectGroupsPaged(
            @Param("enabled") Boolean enabled,
            @Param("searchText") String searchText,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir,
            @Param("offset") int offset,
            @Param("limit") int limit);

    /** TENANT_GROUP 루트 항목만 그룹으로 취급한다. 그 외 id는 null. */
    TenantGroupInternalResponse selectGroupById(@Param("id") long id);

    Long selectCodeGroupIdByKey(@Param("groupKey") String groupKey);

    /** 지정한 공통 코드 그룹(groupKey) 안에서 code에 해당하는 항목 id. 없으면 null. */
    Long selectItemIdByGroupKeyAndCode(
            @Param("groupKey") String groupKey,
            @Param("code") String code);

    int selectNextSortOrder(@Param("groupKey") String groupKey);

    int insertItem(@Param("p") TenantGroupInsertInternalRequest p);

    int updateItemPatch(@Param("p") TenantGroupPatchInternalRequest p);

    int updateItemSortOrder(@Param("id") long id, @Param("sortOrder") int sortOrder);

    int deleteItem(@Param("id") long id);

    /** 자산 저장소 그룹 동일 코드 항목의 하위 코드 수(삭제 차단 판단용). */
    long countMirrorChildren(@Param("code") String code);

    /** 승인 대기 중인 계정 신청 중 이 그룹을 지정한 건수(삭제 차단 판단용). */
    long countPendingAccountRequests(@Param("id") long id);

    long countMembers(
            @Param("id") long id,
            @Param("searchText") String searchText);

    List<TenantGroupMemberInternalResponse> selectMembersPaged(
            @Param("id") long id,
            @Param("searchText") String searchText,
            @Param("offset") int offset,
            @Param("limit") int limit);

    /** 아직 이 그룹에 소속되지 않은 사용자(추가 후보) 수. */
    long countCandidates(
            @Param("id") long id,
            @Param("searchText") String searchText);

    List<TenantGroupCandidateInternalResponse> selectCandidatesPaged(
            @Param("id") long id,
            @Param("searchText") String searchText,
            @Param("offset") int offset,
            @Param("limit") int limit);

    /** 존재하는 사용자 ID만 골라낸다(일괄 추가 전 검증용). */
    List<String> selectExistingUserIds(@Param("userIds") List<String> userIds);

    /** 사용자의 전체 그룹 멤버십(그룹 정렬 순). 기본 그룹 재산정용. */
    List<UserGroupMembershipInternalResponse> selectUserMemberships(@Param("userId") String userId);

    /** 레거시 기본 그룹(cms_user.group_id). 없으면 null. */
    Long selectUserLegacyGroupId(@Param("userId") String userId);

    int insertMembership(
            @Param("userId") String userId,
            @Param("groupId") long groupId,
            @Param("isDefault") boolean isDefault);

    int deleteMembership(
            @Param("userId") String userId,
            @Param("groupId") long groupId);

    /** 사용자의 기본 그룹 플래그를 모두 해제한다(새 기본 지정 전 호출). */
    int clearUserDefaultMemberships(@Param("userId") String userId);

    int setMembershipDefault(
            @Param("userId") String userId,
            @Param("groupId") long groupId);

    /** 레거시 기본 그룹 동기화. groupId가 null이면 소속 없음으로 비운다. */
    int updateUserLegacyGroupId(
            @Param("userId") String userId,
            @Param("groupId") Long groupId);

    long countGroupPermissions(@Param("id") long id);

    List<TenantGroupPermissionInternalResponse> selectGroupPermissions(@Param("id") long id);

    int deleteGroupPermissions(@Param("id") long id);

    int insertGroupPermission(
            @Param("id") long id,
            @Param("resourceCode") String resourceCode,
            @Param("action") String action);

    /** 부여 가능한 리소스 카탈로그(메뉴 ∪ 역할 권한 리소스). */
    List<TenantGroupPermissionCatalogInternalResponse> selectPermissionCatalog();
}
