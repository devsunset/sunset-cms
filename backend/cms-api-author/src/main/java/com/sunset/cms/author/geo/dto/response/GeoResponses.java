package com.sunset.cms.author.geo.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * GEO API 응답 DTO 모음. 베이스 {@code /api/admin/geo} 계약 필드를 고정한다.
 *
 * <p>계약 외 추가 필드({@code source} 등)는 프론트에서 무시해도 되는
 * 보조 정보이며, 계약 필드의 이름·타입은 바꾸지 않는다.</p>
 */
public final class GeoResponses {

    private GeoResponses() {
    }

    /** 경고/이슈 공통 형태. */
    public record Issue(String code, String message, String severity) {
    }

    /** GET /contents/{id}/jsonld */
    public record JsonLdResponse(
            long contentId,
            String schemaType,
            Map<String, Object> jsonLd,
            List<Issue> warnings,
            boolean valid,
            String source) {
    }

    /** 점수 항목 1건. */
    public record ScoreItem(
            String key,
            String label,
            int score,
            int maxScore,
            String evidence,
            String guidance) {
    }

    /** GET /contents/{id}/score, POST /contents/{id}/score/evaluate, 이력 항목 */
    public record ScoreResponse(
            long contentId,
            int totalScore,
            int maxScore,
            String grade,
            List<ScoreItem> items,
            OffsetDateTime evaluatedAt,
            String source) {
    }

    /** GET /scores 항목(콘텐츠별 최신 평가) */
    public record ScoreSummary(
            long contentId,
            String title,
            int totalScore,
            int maxScore,
            String grade,
            OffsetDateTime evaluatedAt) {
    }

    /** 인용 질의 세트 항목 */
    public record CitationQueryResponse(
            long id,
            String engine,
            String queryText,
            Long contentId,
            boolean active,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt) {
    }

    /** 인용 기록 항목 */
    public record CitationRecordResponse(
            long id,
            Long queryId,
            String engine,
            String queryText,
            Long contentId,
            boolean cited,
            String citedUrl,
            OffsetDateTime checkedAt,
            String note,
            String source,
            OffsetDateTime createdAt) {
    }

    /** POST /citations/import */
    public record CitationImportResponse(
            int imported,
            int failed,
            List<ImportError> errors) {

        public record ImportError(int line, String message) {
        }
    }

    /** GET /citations/dashboard */
    public record CitationDashboardResponse(
            long totalChecks,
            long totalCitations,
            double citationRate,
            List<EngineStat> byEngine,
            List<DayStat> byDay) {

        public record EngineStat(String engine, long checks, long citations, double rate) {
        }

        public record DayStat(String date, long checks, long citations, double rate) {
        }
    }

    /** GET /ai/status. 미설정 시 provider/model은 null이다(가짜 표시 금지). */
    public record AiStatusResponse(
            boolean configured,
            String provider,
            String model,
            long monthlyTokenLimit,
            long monthlyTokensUsed) {
    }

    /** POST /ai/generate */
    public record AiGenerateResponse(
            long generationId,
            String status,
            String output,
            int tokensUsed) {
    }

    /** AI 생성 이력 항목(목록·승인·반려 응답) */
    public record AiGenerationResponse(
            long generationId,
            Long contentId,
            String task,
            String status,
            String output,
            int tokensUsed,
            String provider,
            String model,
            String requestedBy,
            String approvedBy,
            OffsetDateTime approvedAt,
            String appliedTo,
            String appliedField,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt) {
    }

    /** GET /contents/{id}/publish-readiness. ready는 항상 true(차단 게이트 없음), issues는 SEO/GEO 경고. */
    public record PublishReadinessResponse(
            long contentId,
            boolean ready,
            List<Issue> issues,
            String source) {
    }
}
