package com.sunset.cms.author.geo.mapper;

import com.sunset.cms.author.geo.dto.row.GeoRows.AiGenerationRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.CitationDayStatRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.CitationEngineStatRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.CitationQueryRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.CitationRecordRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.GeoContentRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.ScoreHistoryRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.ScoreSummaryRow;
import com.sunset.cms.author.geo.dto.row.GeoRows.SeoGeoConfigRow;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * GEO 데이터 접근 계약. SQL은 mapper/com/sunset/cms/author/geo/GeoMapper.xml.
 */
@Mapper
public interface GeoMapper {

    GeoContentRow selectContentSnapshot(@Param("contentId") long contentId);

    long countContent(@Param("contentId") long contentId);

    SeoGeoConfigRow selectSeoGeoConfig(@Param("siteKey") String siteKey);

    // --- 점수 이력 ---
    void insertScoreHistory(
            @Param("contentId") long contentId,
            @Param("totalScore") int totalScore,
            @Param("maxScore") int maxScore,
            @Param("grade") String grade,
            @Param("items") Map<String, Object> items,
            @Param("evaluatedBy") String evaluatedBy,
            @Param("evaluatedAt") OffsetDateTime evaluatedAt,
            @Param("idHolder") Map<String, Object> idHolder);

    List<ScoreHistoryRow> selectScoreHistory(
            @Param("contentId") long contentId, @Param("limit") int limit);

    List<ScoreSummaryRow> selectLatestScores(@Param("limit") int limit);

    // --- 인용 질의 세트 ---
    List<CitationQueryRow> selectCitationQueries();

    CitationQueryRow selectCitationQuery(@Param("id") long id);

    void insertCitationQuery(
            @Param("engine") String engine,
            @Param("queryText") String queryText,
            @Param("contentId") Long contentId,
            @Param("active") boolean active,
            @Param("actor") String actor,
            @Param("idHolder") Map<String, Object> idHolder);

    int updateCitationQuery(
            @Param("id") long id,
            @Param("engine") String engine,
            @Param("queryText") String queryText,
            @Param("contentId") Long contentId,
            @Param("active") boolean active,
            @Param("actor") String actor);

    int deleteCitationQuery(@Param("id") long id);

    // --- 인용 기록 ---
    List<CitationRecordRow> selectCitationRecords(
            @Param("engine") String engine,
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to,
            @Param("limit") int limit);

    void insertCitationRecord(
            @Param("queryId") Long queryId,
            @Param("engine") String engine,
            @Param("queryText") String queryText,
            @Param("contentId") Long contentId,
            @Param("cited") boolean cited,
            @Param("citedUrl") String citedUrl,
            @Param("checkedAt") OffsetDateTime checkedAt,
            @Param("note") String note,
            @Param("source") String source,
            @Param("actor") String actor,
            @Param("idHolder") Map<String, Object> idHolder);

    CitationRecordRow selectCitationRecord(@Param("id") long id);

    int deleteCitationRecord(@Param("id") long id);

    List<CitationEngineStatRow> selectCitationStatsByEngine(@Param("from") OffsetDateTime from);

    List<CitationDayStatRow> selectCitationStatsByDay(@Param("from") OffsetDateTime from);

    // --- AI 생성 이력 ---
    void insertAiGeneration(
            @Param("contentId") Long contentId,
            @Param("task") String task,
            @Param("status") String status,
            @Param("prompt") String prompt,
            @Param("sourceText") String sourceText,
            @Param("output") String output,
            @Param("provider") String provider,
            @Param("model") String model,
            @Param("tokensUsed") int tokensUsed,
            @Param("requestedBy") String requestedBy,
            @Param("errorCode") String errorCode,
            @Param("idHolder") Map<String, Object> idHolder);

    AiGenerationRow selectAiGeneration(@Param("id") long id);

    List<AiGenerationRow> selectAiGenerations(
            @Param("contentId") Long contentId, @Param("limit") int limit);

    int updateAiGenerationDecision(
            @Param("id") long id,
            @Param("status") String status,
            @Param("approvedBy") String approvedBy,
            @Param("appliedTo") String appliedTo,
            @Param("appliedField") String appliedField);

    /** 이번 달(Asia/Seoul) 토큰 사용 합계. */
    long sumAiTokensThisMonth();

    // --- AI 승인 반영(메타데이터 갱신) ---
    int updateRevisionMetadata(
            @Param("revisionId") long revisionId,
            @Param("metadata") Map<String, Object> metadata,
            @Param("updatedBy") String updatedBy);

    int updateMasterMetadata(
            @Param("contentId") long contentId,
            @Param("metadata") Map<String, Object> metadata,
            @Param("updatedBy") String updatedBy);
}
