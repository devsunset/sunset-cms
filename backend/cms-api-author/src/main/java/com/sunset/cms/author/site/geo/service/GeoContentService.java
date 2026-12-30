package com.sunset.cms.author.site.geo.service;

import com.sunset.cms.author.site.seo.dto.response.SeoGeoConfigResponse;

import com.sunset.cms.author.site.geo.dto.response.JsonLdResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoScoreItemResponse;
import com.sunset.cms.author.site.geo.dto.response.ScoreResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoScoreSummaryResponse;
import com.sunset.cms.author.site.geo.dto.response.ScoreHistoryInternalResponse;
import com.sunset.cms.author.site.geo.dto.response.SeoGeoConfigInternalResponse;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.site.geo.service.support.GeoContentSnapshot;
import com.sunset.cms.author.site.geo.service.support.GeoJsonLdBuilder;
import com.sunset.cms.author.site.geo.service.support.GeoScoreEvaluator;

/**
 * 콘텐츠별 JSON-LD 미리보기와 GEO 점수 조회/평가/이력 서비스.
 *
 * <p>GET score는 저장 없이 즉시 계산하고, POST evaluate만 이력 테이블에
 * 적재한다. 사이트 기본 URL·발행자명은 SEO/GEO 설정(DEFAULT)의
 * siteBaseUrl/siteName 계열 키에서 읽는다.</p>
 */
@Service
@RequiredArgsConstructor
public class GeoContentService {

    private static final String DEFAULT_SITE_KEY = "DEFAULT";

    private final GeoMapper geoMapper;
    private final GeoPublishReadinessService readinessService;

    @Transactional(readOnly = true)
    public JsonLdResponse jsonLd(long contentId) {
        GeoContentSnapshot snapshot = readinessService.loadSnapshot(contentId);
        GeoJsonLdBuilder.Result result = buildJsonLd(snapshot);
        return new JsonLdResponse(
                contentId, result.schemaType(), result.jsonLd(),
                result.warnings(), result.valid(), snapshot.source());
    }

    @Transactional(readOnly = true)
    public ScoreResponse score(long contentId) {
        GeoContentSnapshot snapshot = readinessService.loadSnapshot(contentId);
        return evaluate(snapshot, OffsetDateTime.now());
    }

    @Transactional
    public ScoreResponse evaluateAndSave(long contentId, String evaluatedBy) {
        GeoContentSnapshot snapshot = readinessService.loadSnapshot(contentId);
        ScoreResponse response = evaluate(snapshot, OffsetDateTime.now());
        Map<String, Object> itemsWrapper = new HashMap<>();
        itemsWrapper.put("items", response.items().stream().map(GeoContentService::itemToMap).toList());
        Map<String, Object> idHolder = new HashMap<>();
        geoMapper.insertScoreHistory(
                contentId, response.totalScore(), response.maxScore(), response.grade(),
                itemsWrapper, evaluatedBy, response.evaluatedAt(), idHolder);
        return response;
    }

    @Transactional(readOnly = true)
    public List<ScoreResponse> scoreHistory(long contentId, int limit) {
        readinessService.loadSnapshot(contentId);
        int safeLimit = clamp(limit, 1, 100, 20);
        return geoMapper.selectScoreHistory(contentId, safeLimit).stream()
                .map(GeoContentService::toScoreResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<GeoScoreSummaryResponse> latestScores(int limit) {
        int safeLimit = clamp(limit, 1, 200, 50);
        return geoMapper.selectLatestScores(safeLimit).stream()
                .map(r -> new GeoScoreSummaryResponse(
                        r.contentId(), r.title(), r.totalScore(), r.maxScore(), r.grade(), r.evaluatedAt()))
                .toList();
    }

    private ScoreResponse evaluate(GeoContentSnapshot snapshot, OffsetDateTime now) {
        GeoJsonLdBuilder.Result jsonLd = buildJsonLd(snapshot);
        GeoScoreEvaluator.Result result = GeoScoreEvaluator.evaluate(snapshot, jsonLd, now);
        return new ScoreResponse(
                snapshot.contentId(), result.totalScore(), result.maxScore(),
                result.grade(), result.items(), now, snapshot.source());
    }

    private GeoJsonLdBuilder.Result buildJsonLd(GeoContentSnapshot snapshot) {
        SeoGeoConfigInternalResponse configRow = geoMapper.selectSeoGeoConfig(DEFAULT_SITE_KEY);
        Map<String, Object> config = configRow == null || configRow.configJson() == null
                ? Map.of() : configRow.configJson();
        String siteBaseUrl = str(config.get("siteBaseUrl"));
        String publisher = firstNonBlank(
                str(config.get("publisherName")),
                str(config.get("organizationName")),
                str(config.get("siteName")));
        return GeoJsonLdBuilder.build(snapshot, siteBaseUrl, publisher);
    }

    private static Map<String, Object> itemToMap(GeoScoreItemResponse item) {
        Map<String, Object> m = new HashMap<>();
        m.put("key", item.key());
        m.put("label", item.label());
        m.put("score", item.score());
        m.put("maxScore", item.maxScore());
        m.put("evidence", item.evidence());
        m.put("guidance", item.guidance());
        return m;
    }

    private static ScoreResponse toScoreResponse(ScoreHistoryInternalResponse row) {
        List<GeoScoreItemResponse> items = new ArrayList<>();
        Object rawItems = row.items() == null ? null : row.items().get("items");
        if (rawItems instanceof List<?> list) {
            for (Object raw : list) {
                if (raw instanceof Map<?, ?> m) {
                    items.add(new GeoScoreItemResponse(
                            str(m.get("key")), str(m.get("label")),
                            intOf(m.get("score")), intOf(m.get("maxScore")),
                            str(m.get("evidence")), str(m.get("guidance"))));
                }
            }
        }
        return new ScoreResponse(
                row.contentId(), row.totalScore(), row.maxScore(), row.grade(),
                items, row.evaluatedAt(), null);
    }

    static int clamp(int value, int min, int max, int defaultValue) {
        if (value <= 0) {
            return defaultValue;
        }
        return Math.min(Math.max(value, min), max);
    }

    private static int intOf(Object value) {
        return value instanceof Number n ? n.intValue() : 0;
    }

    private static String str(Object value) {
        return value instanceof String s ? s.trim() : "";
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return "";
    }
}
