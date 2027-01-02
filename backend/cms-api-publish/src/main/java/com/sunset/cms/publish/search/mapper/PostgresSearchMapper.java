package com.sunset.cms.publish.search.mapper;

import com.sunset.cms.publish.search.dto.response.PostgresSearchInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** Elasticsearch를 끈 설치의 PostgreSQL 직접 검색 계약. */
@Mapper
public interface PostgresSearchMapper {

    List<PostgresSearchInternalResponse> search(
            @Param("query") String query,
            @Param("offset") int offset,
            @Param("limit") int limit);

    long count(@Param("query") String query);
}
