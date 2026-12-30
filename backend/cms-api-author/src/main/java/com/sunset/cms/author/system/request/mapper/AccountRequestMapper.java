package com.sunset.cms.author.system.request.mapper;

import com.sunset.cms.author.system.request.dto.response.PublicTenantGroupOptionInternalResponse;

import com.sunset.cms.author.system.request.dto.response.AccountRequestDetailInternalResponse;

import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemInternalResponse;

import com.sunset.cms.author.system.request.dto.request.AccountRequestInsertInternalRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestListFilterInternalRequest;
import com.sunset.cms.author.system.request.dto.response.AccountRequestDetailResponse;
import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemResponse;
import com.sunset.cms.author.system.request.dto.response.PublicTenantGroupOptionResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * AccountRequestMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface AccountRequestMapper {

    Long insertAndReturnId(AccountRequestInsertInternalRequest params);

    int countPendingByRequestedUserid(@Param("requestedUserid") String requestedUserid);

    int countPendingByEmailLower(@Param("emailLower") String emailLower);

    List<String> selectAccountRequestNotifierUserIds();

    long countList(@Param("f") AccountRequestListFilterInternalRequest filters);

    List<AccountRequestListItemInternalResponse> selectList(
            @Param("f") AccountRequestListFilterInternalRequest filters,
            @Param("offset") int offset,
            @Param("limit") int limit);

    AccountRequestDetailInternalResponse selectDetailById(@Param("id") long id);

    List<PublicTenantGroupOptionInternalResponse> selectEnabledTenantGroupItems();

    int updateApproved(
            @Param("id") long id,
            @Param("createdUserId") String createdUserId,
            @Param("processedBy") String processedBy);

    int updateRejected(
            @Param("id") long id,
            @Param("rejectReason") String rejectReason,
            @Param("processedBy") String processedBy);
}
