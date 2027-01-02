package com.sunset.cms.author.system.apitoken.mapper;

import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestReviewInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestWriteInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRevokeInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenWriteInternalRequest;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenInternalResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestInternalResponse;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenUsageDayInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** API 신청·토큰 데이터 접근 계약. */
@Mapper
public interface ApiTokenMapper {

    Long insertRequest(ApiTokenRequestWriteInternalRequest params);

    List<ApiTokenRequestInternalResponse> selectRequests(@Param("status") String status);

    ApiTokenRequestInternalResponse selectRequestById(@Param("id") long id);

    Long countPendingRequestByEmail(@Param("email") String email);

    int updateRequestReview(ApiTokenRequestReviewInternalRequest params);

    Long insertToken(ApiTokenWriteInternalRequest params);

    List<ApiTokenInternalResponse> selectTokens(@Param("status") String status);

    ApiTokenInternalResponse selectTokenById(@Param("id") long id);

    int updateTokenRevoke(ApiTokenRevokeInternalRequest params);

    List<ApiTokenUsageDayInternalResponse> selectUsageDays(
            @Param("tokenId") long tokenId, @Param("limit") int limit);
}
