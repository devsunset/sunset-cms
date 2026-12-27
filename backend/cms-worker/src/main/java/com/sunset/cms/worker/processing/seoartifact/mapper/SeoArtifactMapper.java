package com.sunset.cms.worker.processing.seoartifact.mapper;

import com.sunset.cms.worker.processing.seoartifact.dto.row.PublishedUrlRow;
import com.sunset.cms.worker.processing.seoartifact.dto.row.RecentContentRow;
import com.sunset.cms.worker.processing.seoartifact.dto.row.SeoConfigRow;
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

    Long findPendingRefreshEventId(@Param("siteKey") String siteKey);

    void markRefreshEventProcessed(@Param("id") Long id);

    SeoConfigRow findSeoConfigBySiteKey(@Param("siteKey") String siteKey);

    List<PublishedUrlRow> findPublishedUrls();

    List<RecentContentRow> findRecentPublishedContents(@Param("limit") int limit);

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

