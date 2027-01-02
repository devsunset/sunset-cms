package com.sunset.cms.infra.apitoken.mapper;

import com.sunset.cms.infra.apitoken.dto.request.ApiTokenUsageRecordRequest;
import com.sunset.cms.infra.apitoken.dto.response.ApiTokenVerifyInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** API 토큰 인증·사용량 기록 데이터 접근 계약(author·publish 공용). */
@Mapper
public interface ApiTokenVerifyMapper {

    ApiTokenVerifyInternalResponse selectTokenByHash(@Param("tokenHash") String tokenHash);

    int updateTokenUsage(ApiTokenUsageRecordRequest params);

    int upsertTokenUsageDay(ApiTokenUsageRecordRequest params);
}
