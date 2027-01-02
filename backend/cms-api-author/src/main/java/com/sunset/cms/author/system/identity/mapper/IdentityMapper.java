package com.sunset.cms.author.system.identity.mapper;

import com.sunset.cms.author.system.identity.dto.request.IdentityConfigWriteInternalRequest;
import com.sunset.cms.author.system.identity.dto.request.IdentityUserWriteInternalRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigInternalResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityUserInternalResponse;
import java.time.OffsetDateTime;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** SSO·SCIM 설정, 계정 연결, 일회용 티켓, 프로비저닝 사용자 데이터 접근 계약. */
@Mapper
public interface IdentityMapper {

    IdentityConfigInternalResponse selectConfig();

    int updateConfig(IdentityConfigWriteInternalRequest params);

    int updateScimTokenHash(@Param("tokenHash") String tokenHash, @Param("updatedBy") String updatedBy);

    String selectUserIdBySubject(@Param("subject") String subject);

    int upsertIdentityLink(
            @Param("userId") String userId,
            @Param("subject") String subject,
            @Param("email") String email);

    int touchIdentityLinkLogin(@Param("subject") String subject);

    IdentityUserInternalResponse selectUserById(@Param("userId") String userId);

    IdentityUserInternalResponse selectUserByEmail(@Param("email") String email);

    IdentityUserInternalResponse selectUserByExternalId(@Param("externalId") String externalId);

    List<IdentityUserInternalResponse> selectUsers(
            @Param("userName") String userName,
            @Param("offset") int offset,
            @Param("limit") int limit);

    long countUsers(@Param("userName") String userName);

    int insertUser(IdentityUserWriteInternalRequest params);

    int updateUserProfile(IdentityUserWriteInternalRequest params);

    int updateUserAccountStatus(
            @Param("userId") String userId, @Param("accountStatus") String accountStatus);

    int updateUserRole(@Param("userId") String userId, @Param("roleId") String roleId);

    List<IdentityUserInternalResponse> selectUsersByRole(@Param("roleId") String roleId);

    long countRoleById(@Param("roleId") String roleId);

    int insertLoginTicket(
            @Param("ticketHash") String ticketHash,
            @Param("userId") String userId,
            @Param("expiresAt") OffsetDateTime expiresAt);

    String consumeLoginTicket(@Param("ticketHash") String ticketHash);

    int deleteExpiredLoginTickets();
}
