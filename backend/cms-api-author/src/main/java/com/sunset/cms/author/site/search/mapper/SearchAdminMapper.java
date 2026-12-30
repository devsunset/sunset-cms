package com.sunset.cms.author.site.search.mapper;

import com.sunset.cms.common.dto.response.ContentInternalResponse;

import com.sunset.cms.author.site.search.dto.request.SearchReindexHistoryCreateRequest;
import com.sunset.cms.author.site.search.dto.response.SearchReindexHistoryInternalResponse;
import com.sunset.cms.common.dto.response.ContentResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * SearchAdminMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SearchAdminMapper {

    long countPublishedContents();

    List<ContentInternalResponse> selectPublishedContentsForReindex(@Param("offset") int offset, @Param("limit") int limit);

    int insertReindexHistory(SearchReindexHistoryCreateRequest request);

    List<SearchReindexHistoryInternalResponse> selectRecentReindexHistories(@Param("limit") int limit);
}
