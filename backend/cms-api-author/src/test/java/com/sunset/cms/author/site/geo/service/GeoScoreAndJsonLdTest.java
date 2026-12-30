package com.sunset.cms.author.site.geo.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.geo.GeoTestFixtures;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import com.sunset.cms.author.site.geo.service.support.GeoJsonLdBuilder;
import com.sunset.cms.author.site.geo.service.support.GeoScoreEvaluator;

/**
 * GEO 점수 규칙과 JSON-LD 생성 고정 테스트.
 * 규칙 변경 시 GeoScoreEvaluator/GeoJsonLdBuilder와 geo-guide.md를 함께 고친다.
 */
class GeoScoreAndJsonLdTest {

    @Test
    void fullMetadataScoresHighAndJsonLdHasGraph() {
        var snapshot = GeoTestFixtures.snapshot(GeoTestFixtures.fullMetadata());
        var jsonLd = GeoJsonLdBuilder.build(snapshot, "https://example.com", "SUNSET");

        assertThat(jsonLd.schemaType()).isEqualTo("Article");
        assertThat(jsonLd.valid()).isTrue();
        assertThat(jsonLd.warnings()).isEmpty();
        assertThat(jsonLd.jsonLd()).containsKey("@graph");
        List<?> graph = (List<?>) jsonLd.jsonLd().get("@graph");
        assertThat(graph).hasSize(2);

        var score = GeoScoreEvaluator.evaluate(snapshot, jsonLd, GeoTestFixtures.NOW);
        assertThat(score.maxScore()).isEqualTo(100);
        assertThat(score.totalScore()).isEqualTo(100);
        assertThat(score.grade()).isEqualTo("A");
        assertThat(score.items()).hasSize(7);
        assertThat(score.items()).extracting(i -> i.key()).containsExactly(
                "TITLE", "SUMMARY", "SOURCE", "STRUCTURED_DATA", "FAQ", "FRESHNESS", "CITABILITY");
        assertThat(score.items().stream().mapToInt(i -> i.maxScore()).sum()).isEqualTo(100);
        assertThat(score.items()).allSatisfy(item -> {
            assertThat(item.evidence()).isNotBlank();
            assertThat(item.guidance()).isNotBlank();
        });
    }

    @Test
    void emptyMetadataScoresLowWithGuidance() {
        var snapshot = GeoTestFixtures.snapshot(Map.of());
        var jsonLd = GeoJsonLdBuilder.build(snapshot, "", "");
        var score = GeoScoreEvaluator.evaluate(snapshot, jsonLd, GeoTestFixtures.NOW);

        assertThat(score.totalScore()).isLessThan(40);
        assertThat(score.grade()).isEqualTo("F");
        assertThat(jsonLd.warnings()).extracting(w -> w.code())
                .contains("MISSING_DESCRIPTION", "MISSING_IMAGE", "MISSING_URL");
        // 제목은 마스터 title 폴백이 있어 headline 경고는 없다.
        assertThat(jsonLd.warnings()).extracting(w -> w.code())
                .doesNotContain("MISSING_HEADLINE");
    }

    @Test
    void schemaTypeResolvedFromContentTypeHint() {
        assertThat(schemaTypeOf("NEWS")).isEqualTo("NewsArticle");
        assertThat(schemaTypeOf("FAQ")).isEqualTo("FAQPage");
        assertThat(schemaTypeOf("HOWTO")).isEqualTo("HowTo");
        assertThat(schemaTypeOf("GUIDE")).isEqualTo("HowTo");
        assertThat(schemaTypeOf("NOTICE")).isEqualTo("NewsArticle");
        assertThat(schemaTypeOf("")).isEqualTo("Article");
    }

    @Test
    @SuppressWarnings("unchecked")
    void faqPageWithoutCompleteFaqFallsBackToArticle() {
        Map<String, Object> metadata = GeoTestFixtures.fullMetadata();
        Map<String, Object> page = new LinkedHashMap<>((Map<String, Object>) metadata.get("page"));
        page.put("meta", Map.of("contentType", "FAQ"));
        page.put("geo", Map.of("aiSummary", "요약", "faqSchema",
                List.of(Map.of("question", "질문만 있음", "answer", ""))));
        metadata.put("page", page);

        var jsonLd = GeoJsonLdBuilder.build(
                GeoTestFixtures.snapshot(metadata), "https://example.com", "");
        // 공개 출력과 동일하게 Article로 폴백한다(미리보기·공개 불일치 방지).
        assertThat(jsonLd.schemaType()).isEqualTo("Article");
        assertThat(jsonLd.valid()).isTrue();
        assertThat(jsonLd.warnings()).extracting(w -> w.code()).contains("FAQ_EMPTY", "FAQ_INCOMPLETE");
    }

    @Test
    @SuppressWarnings("unchecked")
    void howToUsesHeadingsAsSteps() {
        Map<String, Object> metadata = GeoTestFixtures.fullMetadata();
        Map<String, Object> page = new LinkedHashMap<>((Map<String, Object>) metadata.get("page"));
        page.put("meta", Map.of("contentType", "GUIDE"));
        metadata.put("page", page);

        var jsonLd = GeoJsonLdBuilder.build(
                GeoTestFixtures.snapshot(metadata), "https://example.com", "");
        assertThat(jsonLd.schemaType()).isEqualTo("HowTo");
        assertThat(jsonLd.valid()).isTrue();
        // FAQ가 있으면 @graph로 묶인다.
        List<?> graph = (List<?>) jsonLd.jsonLd().get("@graph");
        Map<?, ?> howTo = (Map<?, ?>) graph.get(0);
        assertThat((List<?>) howTo.get("step")).hasSize(2);
    }

    @Test
    void gradeBoundaries() {
        assertThat(GeoScoreEvaluator.grade(85)).isEqualTo("A");
        assertThat(GeoScoreEvaluator.grade(84)).isEqualTo("B");
        assertThat(GeoScoreEvaluator.grade(70)).isEqualTo("B");
        assertThat(GeoScoreEvaluator.grade(55)).isEqualTo("C");
        assertThat(GeoScoreEvaluator.grade(40)).isEqualTo("D");
        assertThat(GeoScoreEvaluator.grade(39)).isEqualTo("F");
    }

    @SuppressWarnings("unchecked")
    private String schemaTypeOf(String contentType) {
        Map<String, Object> metadata = GeoTestFixtures.fullMetadata();
        Map<String, Object> page = new LinkedHashMap<>((Map<String, Object>) metadata.get("page"));
        page.put("meta", Map.of("contentType", contentType));
        metadata.put("page", page);
        return GeoJsonLdBuilder.build(GeoTestFixtures.snapshot(metadata), "", "").schemaType();
    }
}
