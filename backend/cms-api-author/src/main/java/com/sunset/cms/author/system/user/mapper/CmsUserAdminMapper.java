package com.sunset.cms.author.system.user.mapper;

import com.sunset.cms.author.system.user.dto.response.AdminUserGroupMembershipInternalResponse;

import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionInternalResponse;

import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionInternalResponse;

import com.sunset.cms.author.system.user.dto.response.AdminUserDetailInternalResponse;

import com.sunset.cms.author.system.user.dto.response.AdminUserListItemInternalResponse;

import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserGroupMembershipResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserInsertInternalRequest;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.dto.response.CmsUserEmailInternalResponse;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.request.AdminUserUpdateInternalRequest;
import com.sunset.cms.author.system.user.dto.request.CmsUserInternalRequest;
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

    List<AdminUserListItemInternalResponse> selectList(CmsUserInternalRequest query);

    long countByFilter(CmsUserInternalRequest query);

    AdminUserDetailInternalResponse selectDetailByUserId(@Param("userId") String userId);

    List<AdminUserRoleOptionInternalResponse> selectAllRoles();

    List<AdminDepartmentOptionInternalResponse> selectEnabledDepartments();

    long countEnabledDepartmentById(@Param("id") long id);

    long countRoleById(@Param("id") String id);

    String selectRoleNameById(@Param("id") String id);

    long countUserIdExceptId(@Param("userId") String userId, @Param("excludeUserId") String excludeUserId);

    long countByUserId(@Param("userId") String userId);

    long countByEmail(@Param("email") String email);

    int insertUser(AdminUserInsertInternalRequest params);

    int updateUserSelective(AdminUserUpdateInternalRequest params);

    List<AdminUserGroupMembershipInternalResponse> selectGroupMembershipsByUserId(@Param("userId") String userId);

    int deleteUserGroups(@Param("userId") String userId);

    int insertUserGroup(
            @Param("userId") String userId,
            @Param("groupId") long groupId,
            @Param("isDefault") boolean isDefault);

    int updateUserGroupId(@Param("userId") String userId, @Param("groupId") Long groupId);

    long countEnabledGroupsByIds(@Param("ids") List<Long> ids);

    List<CmsUserEmailInternalResponse> selectEmailsByUserIds(@Param("ids") List<String> ids);

    long countActiveSuperAdmins();

    String selectAdminSkinByUserId(@Param("userId") String userId);

    int updateAdminSkin(@Param("userId") String userId, @Param("skin") String skin);
}
