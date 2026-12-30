package com.sunset.cms.author.content.taxonomy.mapper;

import com.sunset.cms.author.content.taxonomy.dto.response.ContentTaxonomyMapInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentTaxonomyMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentTaxonomyMapper {

    List<ContentTaxonomyMapInternalResponse> selectMappingsByContentId(@Param("contentId") long contentId);

    int deleteMappingsByContentId(@Param("contentId") long contentId);

    int insertMappings(@Param("contentId") long contentId, @Param("taxonomyIds") List<Long> taxonomyIds);
}

