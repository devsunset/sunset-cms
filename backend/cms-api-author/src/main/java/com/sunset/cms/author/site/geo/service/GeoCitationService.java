package com.sunset.cms.author.site.geo.service;

import com.sunset.cms.author.site.geo.citation.CitationCsvParser;
import com.sunset.cms.author.site.geo.dto.request.CitationQueryRequest;
import com.sunset.cms.author.site.geo.dto.request.CitationRecordRequest;
import com.sunset.cms.author.site.geo.dto.response.CitationDashboardResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationDayStatResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationEngineStatResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationImportErrorResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationImportResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationQueryResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationRecordResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationQueryInternalResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationRecordInternalResponse;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * AI 인용 질의 세트·인용 기록·CSV 가져오기·대시보드 서비스.
 * 기록은 수동 입력과 CSV 가져오기만 적재하며 가짜 데이터를 만들지 않는다.
 */
@Service
@RequiredArgsConstructor
public class GeoCitationService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final List<String> ENGINE_ORDER =
            List.of("CHATGPT", "PERPLEXITY", "GEMINI", "CLAUDE", "OTHER");

    private final GeoMapper geoMapper;

    // --- 질의 세트 CRUD ---

    @Transactional(readOnly = true)
    public List<CitationQueryResponse> listQueries() {
        return geoMapper.selectCitationQueries().stream().map(GeoCitationService::toQueryResponse).toList();
    }

    @Transactional
    public CitationQueryResponse createQuery(CitationQueryRequest request, String actor) {
        assertContentExistsIfPresent(request.contentId());
        Map<String, Object> idHolder = new HashMap<>();
        geoMapper.insertCitationQuery(
                request.engine(), request.queryText().trim(), request.contentId(),
                request.active() == null || request.active(), actor, idHolder);
        return toQueryResponse(requireQuery(idOf(idHolder)));
    }

    @Transactional
    public CitationQueryResponse updateQuery(long id, CitationQueryRequest request, String actor) {
        requireQuery(id);
        assertContentExistsIfPresent(request.contentId());
        geoMapper.updateCitationQuery(
                id, request.engine(), request.queryText().trim(), request.contentId(),
                request.active() == null || request.active(), actor);
        return toQueryResponse(requireQuery(id));
    }

    @Transactional
    public void deleteQuery(long id) {
        if (geoMapper.deleteCitationQuery(id) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "인용 질의를 찾을 수 없습니다: " + id);
        }
    }

    // --- 인용 기록 ---

    @Transactional(readOnly = true)
    public List<CitationRecordResponse> listRecords(
            String engine, OffsetDateTime from, OffsetDateTime to, int limit) {
        String normalizedEngine = normalizeEngineFilter(engine);
        int safeLimit = GeoContentService.clamp(limit, 1, 500, 100);
        return geoMapper.selectCitationRecords(normalizedEngine, from, to, safeLimit).stream()
                .map(GeoCitationService::toRecordResponse)
                .toList();
    }

    @Transactional
    public CitationRecordResponse createRecord(CitationRecordRequest request, String actor) {
        if (request.cited() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "cited는 필수입니다.");
        }
        assertContentExistsIfPresent(request.contentId());
        if (request.citationQueryId() != null) {
            requireQuery(request.citationQueryId());
        }
        Map<String, Object> idHolder = new HashMap<>();
        geoMapper.insertCitationRecord(
                request.citationQueryId(), request.engine(), request.queryText().trim(),
                request.contentId(),
                request.cited(), blankToNull(request.citedUrl()), request.checkedAt(),
                blankToNull(request.note()), "MANUAL", actor, idHolder);
        return toRecordResponse(geoMapper.selectCitationRecord(idOf(idHolder)));
    }

    @Transactional
    public void deleteRecord(long id) {
        if (geoMapper.deleteCitationRecord(id) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "인용 기록을 찾을 수 없습니다: " + id);
        }
    }

    /**
     * CSV 가져오기. 행 단위 부분 성공을 허용한다: 검증 실패 행은 errors에
     * 모으고 성공 행만 적재한다. contentId가 존재하지 않는 행도 실패로 센다.
     */
    @Transactional
    public CitationImportResponse importCsv(String csv, String actor) {
        CitationCsvParser.Result parsed = CitationCsvParser.parse(csv);
        List<CitationImportErrorResponse> errors = new ArrayList<>(
                parsed.errors().stream()
                        .map(e -> new CitationImportErrorResponse(e.line(), e.message()))
                        .toList());
        int imported = 0;
        for (CitationCsvParser.Row row : parsed.rows()) {
            if (row.contentId() != null && geoMapper.countContent(row.contentId()) == 0) {
                errors.add(new CitationImportErrorResponse(
                        row.line(), "존재하지 않는 contentId입니다: " + row.contentId()));
                continue;
            }
            Map<String, Object> idHolder = new HashMap<>();
            geoMapper.insertCitationRecord(
                    null, row.engine(), row.queryText(), row.contentId(), row.cited(),
                    row.citedUrl(), row.checkedAt(), row.note(), "CSV_IMPORT", actor, idHolder);
            imported++;
        }
        errors.sort((a, b) -> Integer.compare(a.line(), b.line()));
        return new CitationImportResponse(imported, errors.size(), errors);
    }

    // --- 대시보드 ---

    /**
     * 최근 days일(Asia/Seoul 날짜 기준, 오늘 포함) 인용률 집계.
     * 기록이 없는 엔진·날짜도 0으로 채워 차트 축이 흔들리지 않게 한다.
     */
    @Transactional(readOnly = true)
    public CitationDashboardResponse dashboard(int days) {
        int safeDays = GeoContentService.clamp(days, 1, 365, 30);
        LocalDate today = LocalDate.now(SEOUL);
        LocalDate startDate = today.minusDays(safeDays - 1L);
        OffsetDateTime from = startDate.atStartOfDay(SEOUL).toOffsetDateTime();

        Map<String, long[]> byEngineMap = new HashMap<>();
        long totalChecks = 0;
        long totalCitations = 0;
        for (var row : geoMapper.selectCitationStatsByEngine(from)) {
            byEngineMap.put(row.engine(), new long[]{row.checks(), row.citations()});
            totalChecks += row.checks();
            totalCitations += row.citations();
        }
        List<CitationEngineStatResponse> byEngine = ENGINE_ORDER.stream()
                .map(engine -> {
                    long[] v = byEngineMap.getOrDefault(engine, new long[]{0, 0});
                    return new CitationEngineStatResponse(engine, v[0], v[1], rate(v[1], v[0]));
                })
                .toList();

        Map<String, long[]> byDayMap = new HashMap<>();
        for (var row : geoMapper.selectCitationStatsByDay(from)) {
            byDayMap.put(row.date(), new long[]{row.checks(), row.citations()});
        }
        List<CitationDayStatResponse> byDay = new ArrayList<>();
        for (int i = 0; i < safeDays; i++) {
            LocalDate date = startDate.plusDays(i);
            long[] v = byDayMap.getOrDefault(date.toString(), new long[]{0, 0});
            byDay.add(new CitationDayStatResponse(date.toString(), v[0], v[1], rate(v[1], v[0])));
        }
        return new CitationDashboardResponse(
                totalChecks, totalCitations, rate(totalCitations, totalChecks), byEngine, byDay);
    }

    static double rate(long citations, long checks) {
        if (checks <= 0) {
            return 0.0;
        }
        return Math.round((double) citations / checks * 10000.0) / 10000.0;
    }

    private CitationQueryInternalResponse requireQuery(long id) {
        CitationQueryInternalResponse row = geoMapper.selectCitationQuery(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "인용 질의를 찾을 수 없습니다: " + id);
        }
        return row;
    }

    private void assertContentExistsIfPresent(Long contentId) {
        if (contentId != null && geoMapper.countContent(contentId) == 0) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, "콘텐츠를 찾을 수 없습니다: " + contentId);
        }
    }

    private static String normalizeEngineFilter(String engine) {
        if (engine == null || engine.isBlank()) {
            return null;
        }
        String normalized = engine.trim().toUpperCase();
        if (!CitationCsvParser.ENGINES.contains(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "engine은 CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER 중 하나여야 합니다: " + engine);
        }
        return normalized;
    }

    private static long idOf(Map<String, Object> idHolder) {
        Object id = idHolder.get("id");
        if (id instanceof Number n) {
            return n.longValue();
        }
        throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성된 ID를 확인할 수 없습니다.");
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static CitationQueryResponse toQueryResponse(CitationQueryInternalResponse r) {
        return new CitationQueryResponse(
                r.id(), r.engine(), r.queryText(), r.contentId(), r.active(),
                r.createdAt(), r.updatedAt());
    }

    private static CitationRecordResponse toRecordResponse(CitationRecordInternalResponse r) {
        return new CitationRecordResponse(
                r.id(), r.queryId(), r.engine(), r.queryText(), r.contentId(), r.cited(),
                r.citedUrl(), r.checkedAt(), r.note(), r.source(), r.createdAt());
    }
}
