package com.sunset.cms.author.site.seo.mapper;

import com.sunset.cms.author.site.seo.dto.response.SeoGeoConfigInternalResponse;

import com.sunset.cms.author.site.seo.dto.response.SeoGeoConfigResponse;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * SeoGeoConfigMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SeoGeoConfigMapper {

    SeoGeoConfigInternalResponse selectBySiteKey(@Param("siteKey") String siteKey);

    void upsert(
            @Param("siteKey") String siteKey,
            @Param("configJson") Map<String, Object> configJson,
            @Param("updatedBy") String updatedBy);
}

