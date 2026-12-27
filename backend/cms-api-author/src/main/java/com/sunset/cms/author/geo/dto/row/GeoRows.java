package com.sunset.cms.author.geo.dto.row;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * GEO 매퍼 조회 행(row) 모음. MyBatis 생성자 매핑 대상이라 필드 순서가
 * 매퍼 XML의 constructor arg 순서와 일치해야 한다.
 */
public final class GeoRows {

    private GeoRows() {
    }

    /**
     * 콘텐츠 마스터 + 활성 리비전 + 유형 + 작성자 조인 행.
     * 평가 대상 스냅샷은 활성 리비전이 있으면 리비전, 없으면 마스터다.
     */
    public record GeoContentRow(
            Long contentId,
            String title,
            String slug,
            String serviceStatus,
            OffsetDateTime publishedAt,
            OffsetDateTime masterUpdatedAt,
            String authorId,
            String authorName,
            String contentTypeCode,
            String contentTypeName,
            Map<String, Object> masterMetadata,
            Long revisionId,
            String revisionTitle,
            String revisionSlug,
            String workflowStatus,
            Map<String, Object> revisionMetadata,
            OffsetDateTime revisionUpdatedAt) {
    }

    /** cms_site_seo_geo_config 행(사이트 기본 URL·발행자명 추출용). */
    public record SeoGeoConfigRow(Map<String, Object> configJson) {
    }

    /**
     * 점수 이력 행. items는 기존 JsonbTypeHandler(Map 전용)를 재사용하기 위해
     * {@code {"items":[...]}} 객체 형태로 저장한다.
     */
    public record ScoreHistoryRow(
            Long contentId,
            Integer totalScore,
            Integer maxScore,
            String grade,
            Map<String, Object> items,
            OffsetDateTime evaluatedAt) {
    }

    /** 콘텐츠별 최신 점수 행. */
    public record ScoreSummaryRow(
            Long contentId,
            String title,
            Integer totalScore,
            Integer maxScore,
            String grade,
            OffsetDateTime evaluatedAt) {
    }

    /** 인용 질의 행. */
    public record CitationQueryRow(
            Long id,
            String engine,
            String queryText,
            Long contentId,
            Boolean active,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt) {
    }

    /** 인용 기록 행. */
    public record CitationRecordRow(
            Long id,
            Long queryId,
            String engine,
            String queryText,
            Long contentId,
            Boolean cited,
            String citedUrl,
            OffsetDateTime checkedAt,
            String note,
            String source,
            OffsetDateTime createdAt) {
    }

    /** 대시보드 엔진별 집계 행. */
    public record CitationEngineStatRow(String engine, Long checks, Long citations) {
    }

    /** 대시보드 일자별 집계 행(date는 yyyy-MM-dd, Asia/Seoul 기준). */
    public record CitationDayStatRow(String date, Long checks, Long citations) {
    }

    /** AI 생성 이력 행. */
    public record AiGenerationRow(
            Long id,
            Long contentId,
            String task,
            String status,
            String prompt,
            String sourceText,
            String output,
            String provider,
            String model,
            Integer tokensUsed,
            String requestedBy,
            String approvedBy,
            OffsetDateTime approvedAt,
            String appliedTo,
            String appliedField,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt) {
    }
}
