package com.sunset.cms.author.system.user.mapper;

import com.sunset.cms.author.system.user.dto.row.AdminUserGroupMembershipRow;

import com.sunset.cms.author.system.user.dto.row.AdminDepartmentOptionRow;

import com.sunset.cms.author.system.user.dto.row.AdminUserRoleOptionRow;

import com.sunset.cms.author.system.user.dto.row.AdminUserDetailRow;

import com.sunset.cms.author.system.user.dto.row.AdminUserListItemRow;

import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserGroupMembershipResponse;
import com.sunset.cms.author.system.user.dto.params.AdminUserInsertParams;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.row.CmsUserEmailRow;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.params.AdminUserUpdateParams;
import com.sunset.cms.author.system.user.dto.params.CmsUserParams;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
/**
 * CmsUserAdminMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface CmsUserAdminMapper {

    List<AdminUserListItemRow> selectList(CmsUserParams query);

    long countByFilter(CmsUserParams query);

    AdminUserDetailRow selectDetailByUserId(@Param("userId") String userId);

    List<AdminUserRoleOptionRow> selectAllRoles();

    List<AdminDepartmentOptionRow> selectEnabledDepartments();

    long countEnabledDepartmentById(@Param("id") long id);

    long countRoleById(@Param("id") String id);

    String selectRoleNameById(@Param("id") String id);

    long countUserIdExceptId(@Param("userId") String userId, @Param("excludeUserId") String excludeUserId);

    long countByUserId(@Param("userId") String userId);

    long countByEmail(@Param("email") String email);

    int insertUser(AdminUserInsertParams params);

    int updateUserSelective(AdminUserUpdateParams params);

    List<AdminUserGroupMembershipRow> selectGroupMembershipsByUserId(@Param("userId") String userId);

    int deleteUserGroups(@Param("userId") String userId);

    int insertUserGroup(
            @Param("userId") String userId,
            @Param("groupId") long groupId,
            @Param("isDefault") boolean isDefault);

    int updateUserGroupId(@Param("userId") String userId, @Param("groupId") Long groupId);

    long countEnabledGroupsByIds(@Param("ids") List<Long> ids);

    List<CmsUserEmailRow> selectEmailsByUserIds(@Param("ids") List<String> ids);

    long countActiveSuperAdmins();

    String selectAdminSkinByUserId(@Param("userId") String userId);

    int updateAdminSkin(@Param("userId") String userId, @Param("skin") String skin);
}
