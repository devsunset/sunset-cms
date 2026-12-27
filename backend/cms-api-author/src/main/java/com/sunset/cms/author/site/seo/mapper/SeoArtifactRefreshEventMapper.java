package com.sunset.cms.author.site.seo.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * SeoArtifactRefreshEventMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SeoArtifactRefreshEventMapper {

    void insertRefreshEvent(
            @Param("siteKey") String siteKey,
            @Param("reason") String reason,
            @Param("createdBy") String createdBy);
}

