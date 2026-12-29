package com.sunset.cms.publish.seo.mapper;

import com.sunset.cms.publish.seo.dto.row.SeoArtifactRow;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * SeoArtifactPublishMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SeoArtifactPublishMapper {

    SeoArtifactRow selectBySiteKeyAndType(
            @Param("siteKey") String siteKey,
            @Param("artifactType") String artifactType);

    SeoArtifactRow selectBySiteKeyTypeAndKey(
            @Param("siteKey") String siteKey,
            @Param("artifactType") String artifactType,
            @Param("artifactKey") String artifactKey);

    List<SeoArtifactRow> selectBySiteKeyAndTypeAllKeys(
            @Param("siteKey") String siteKey,
            @Param("artifactType") String artifactType);

    List<SeoArtifactRow> selectBySiteKey(@Param("siteKey") String siteKey);
}

