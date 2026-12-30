package com.sunset.cms.author.system.rbac.mapper;

import com.sunset.cms.author.system.rbac.dto.response.CmsMenuInternalResponse;
import com.sunset.cms.author.system.rbac.dto.response.CmsRoleInternalResponse;
import com.sunset.cms.author.system.rbac.dto.response.RoleMenuAccessInternalResponse;
import com.sunset.cms.author.system.rbac.dto.response.RoleMenuActionInternalResponse;
import com.sunset.cms.author.system.rbac.dto.request.RolePermissionBulkItemInternalRequest;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * RbacMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface RbacMapper {

    List<String> selectPermissionKeys(@Param("roleId") String roleId);

    /** 사용 중(enabled)인 소속 그룹(멤버십+레거시 기본 그룹)의 추가 권한 키. */
    List<String> selectGroupPermissionKeys(@Param("userId") String userId);

    List<CmsMenuInternalResponse> selectEnabledMenusOrdered();

    /** 사이드바: 역할별 메뉴 접근 허용된 항목만 */
    List<CmsMenuInternalResponse> selectMenusForRoleAccessible(@Param("roleId") String roleId);

    /** 관리 화면: 비활성 메뉴 포함 전체 */
    List<CmsMenuInternalResponse> selectAllMenusForAdmin();

    /** 메뉴 화면 설명 수정 */
    int updateMenuDescription(@Param("id") long id, @Param("description") String description);

    int updateMenuSupportsExcelExport(@Param("id") long id, @Param("supportsExcelExport") boolean supportsExcelExport);

    int updateMenuSidebarVisible(@Param("id") long id, @Param("sidebarVisible") boolean sidebarVisible);

    int clearAllowExportForMenu(@Param("menuId") long menuId);

    List<String> selectRoleIdsForMenuActions(@Param("menuId") long menuId);

    /** 그룹에 속한 메뉴 id 목록(현재 정렬 순) */
    List<Long> selectMenuIdsByGroupLabel(@Param("groupLabel") String groupLabel);

    int updateMenuSortOrder(@Param("id") long id, @Param("sortOrder") int sortOrder);

    List<CmsRoleInternalResponse> selectAllRolesOrdered();

    List<RoleMenuAccessInternalResponse> selectAllRoleMenuAccess();

    List<RoleMenuActionInternalResponse> selectAllRoleMenuActions();

    Boolean selectRoleMenuAllowed(@Param("roleId") String roleId, @Param("menuId") long menuId);

    int upsertRoleMenuAccess(
            @Param("roleId") String roleId, @Param("menuId") long menuId, @Param("allowed") boolean allowed);

    int upsertRoleMenuAction(
            @Param("roleId") String roleId,
            @Param("menuId") long menuId,
            @Param("allowRead") boolean allowRead,
            @Param("allowCreate") boolean allowCreate,
            @Param("allowUpdate") boolean allowUpdate,
            @Param("allowDelete") boolean allowDelete,
            @Param("allowExport") boolean allowExport);

    /**
     * 메뉴 resource_code에 해당하는 역할 권한만 삭제한다(매트릭스 재구성 대상).
     * 메뉴로 표현되지 않는 코드(ASSET, ASSET_VERSION 등)는 매트릭스 저장으로
     * 사라지면 안 되므로 건드리지 않는다.
     */
    int deleteMenuRolePermissionsByRole(@Param("roleId") String roleId);

    /**
     * 권한 키를 한 번에 삽입. 빈 목록이면 호출하지 말 것.
     */
    int insertRolePermissionsBulk(
            @Param("roleId") String roleId,
            @Param("items") List<RolePermissionBulkItemInternalRequest> items);

    List<String> selectAggregatedPermissionKeysFromMenu(@Param("roleId") String roleId);
}
