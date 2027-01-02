package com.sunset.cms.author.system.health.mapper;

import com.sunset.cms.author.system.health.dto.request.SiteHealthRunCreateInternalRequest;
import com.sunset.cms.author.system.health.dto.response.SiteHealthDatabaseInternalResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthRunInternalResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthWorkerInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 사이트 상태 점검 데이터 접근 계약(DB·worker 큐 점검과 실행 이력). */
@Mapper
public interface SiteHealthMapper {

    SiteHealthDatabaseInternalResponse selectDatabaseProbe();

    SiteHealthWorkerInternalResponse selectWorkerQueueProbe();

    Long insertRun(SiteHealthRunCreateInternalRequest params);

    SiteHealthRunInternalResponse selectLatestRun();

    List<SiteHealthRunInternalResponse> selectRecentRuns(@Param("limit") int limit);
}
