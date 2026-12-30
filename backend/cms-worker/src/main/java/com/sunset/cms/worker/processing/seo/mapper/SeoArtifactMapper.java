package com.sunset.cms.worker.processing.seo.mapper;

import com.sunset.cms.worker.processing.seo.dto.response.PublishedUrlInternalResponse;
import com.sunset.cms.worker.processing.seo.dto.response.RecentContentInternalResponse;
import com.sunset.cms.worker.processing.seo.dto.response.SeoConfigInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * SeoArtifactMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SeoArtifactMapper {

    Long selectPendingRefreshEventId(@Param("siteKey") String siteKey);

    void markRefreshEventProcessed(@Param("id") Long id);

    SeoConfigInternalResponse selectSeoConfigBySiteKey(@Param("siteKey") String siteKey);

    List<PublishedUrlInternalResponse> selectPublishedUrls();

    List<RecentContentInternalResponse> selectRecentPublishedContents(@Param("limit") int limit);

    void upsertSeoArtifact(
            @Param("siteKey") String siteKey,
            @Param("artifactType") String artifactType,
            @Param("artifactKey") String artifactKey,
            @Param("contentText") String contentText,
            @Param("checksum") String checksum,
            @Param("sourceVersion") long sourceVersion,
            @Param("generatedBy") String generatedBy);

    void deleteSeoArtifactsByType(
            @Param("siteKey") String siteKey,
            @Param("artifactType") String artifactType);
}

