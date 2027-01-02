package com.sunset.cms.author.site.cdn.mapper;

import com.sunset.cms.author.site.cdn.dto.request.CdnPurgeLogInsertInternalRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnTargetWriteInternalRequest;
import com.sunset.cms.author.site.cdn.dto.response.CdnPurgeLogInternalResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnTargetInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** CDN 대상·purge 이력 데이터 접근 계약. */
@Mapper
public interface CdnMapper {

    List<CdnTargetInternalResponse> selectTargets();

    CdnTargetInternalResponse selectTargetById(@Param("id") long id);

    Long insertTarget(CdnTargetWriteInternalRequest params);

    int updateTarget(CdnTargetWriteInternalRequest params);

    int deleteTarget(@Param("id") long id);

    int insertPurgeLog(CdnPurgeLogInsertInternalRequest params);

    List<CdnPurgeLogInternalResponse> selectRecentPurgeLogs(@Param("limit") int limit);

    CdnPurgeLogInternalResponse selectPurgeLogById(@Param("id") long id);
}
