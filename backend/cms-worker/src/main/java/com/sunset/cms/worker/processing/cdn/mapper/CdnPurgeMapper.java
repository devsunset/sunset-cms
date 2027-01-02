package com.sunset.cms.worker.processing.cdn.mapper;

import com.sunset.cms.worker.processing.cdn.dto.request.CdnPurgeLogInsertInternalRequest;
import com.sunset.cms.worker.processing.cdn.dto.response.CdnTargetInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** Worker CDN purge 대상 조회·이력 적재 데이터 접근 계약. */
@Mapper
public interface CdnPurgeMapper {

    List<CdnTargetInternalResponse> selectEnabledTargets();

    String selectContentSlug(@Param("contentId") long contentId);

    int insertPurgeLog(CdnPurgeLogInsertInternalRequest params);
}
