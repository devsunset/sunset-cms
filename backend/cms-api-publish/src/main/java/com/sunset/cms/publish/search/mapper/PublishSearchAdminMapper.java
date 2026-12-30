package com.sunset.cms.publish.search.mapper;

import com.sunset.cms.publish.search.dto.request.PublishSearchReindexHistoryCreateRequest;
import com.sunset.cms.publish.search.dto.response.PublishSearchReindexHistoryInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * PublishSearchAdminMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface PublishSearchAdminMapper {

    int insertReindexHistory(PublishSearchReindexHistoryCreateRequest request);

    List<PublishSearchReindexHistoryInternalResponse> selectRecentReindexHistories(@Param("limit") int limit);
}
