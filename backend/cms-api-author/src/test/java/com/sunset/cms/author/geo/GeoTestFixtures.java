package com.sunset.cms.author.geo;

import com.sunset.cms.author.geo.dto.row.GeoRows.GeoContentRow;
import com.sunset.cms.author.geo.service.GeoContentSnapshot;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** GEO 테스트용 콘텐츠 메타데이터/스냅샷 픽스처. */
public final class GeoTestFixtures {

    public static final OffsetDateTime NOW = OffsetDateTime.parse("2026-12-27T12:00:00+09:00");

    private GeoTestFixtures() {
    }

    /** 전 항목 만점에 가까운 메타데이터. */
    public static Map<String, Object> fullMetadata() {
        Map<String, Object> page = new LinkedHashMap<>();
        page.put("meta", Map.of(
                "contentType", "ARTICLE",
                "category", "금리",
                "tags", List.of("기준금리", "예금"),
                "language", "ko-KR"));
        page.put("seo", Map.of(
                "title", "2026년 기준금리 전망과 예금 금리 비교 가이드",
                "description", "기준금리 전망과 주요 은행 예금 금리를 비교해 정리했습니다. 금리 결정 일정과 우대 조건까지 확인하세요.",
                "keywords", List.of("기준금리", "예금금리"),
                "canonicalUrl", "https://example.com/contents/rate-guide",
                "ogImage", "https://example.com/images/rate.png"));
        page.put("geo", Map.of(
                "aiSummary", "한국은행 기준금리는 연 3.50%로 동결됐고, 주요 은행 1년 만기 예금 금리는 "
                        + "연 3.2~3.8% 구간입니다. 우대 조건 충족 시 최대 0.5%p 추가 금리가 적용됩니다.",
                "faqSchema", List.of(
                        Map.of("question", "기준금리는 얼마인가요?", "answer", "연 3.50%입니다."),
                        Map.of("question", "예금 금리가 가장 높은 은행은?", "answer", "우대 포함 연 3.8% 수준입니다."),
                        Map.of("question", "금리 결정 일정은?", "answer", "연 8회 금융통화위원회에서 결정합니다.")),
                "llm", Map.of(
                        "aiKeyPoints", List.of("기준금리 3.50% 동결", "예금 금리 3.2~3.8%", "우대 최대 0.5%p"),
                        "aiEntities", List.of("한국은행", "금융통화위원회"))));
        page.put("financial", Map.of(
                "source", "한국은행",
                "sourceUrl", "https://www.bok.or.kr",
                "asOfDate", "2026-12-20",
                "disclaimer", "본 콘텐츠는 투자 권유가 아니며, 투자 판단과 손실에 대한 책임은 투자자 본인에게 있습니다.",
                "reviewStatus", "APPROVED"));
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("schemaVersion", 1);
        metadata.put("page", page);
        metadata.put("blocks", List.of(
                Map.of("id", "b1", "type", "HEADING", "data", Map.of("text", "기준금리 동향")),
                Map.of("id", "b2", "type", "RICH_TEXT", "data", Map.of("text", "본문 ".repeat(300))),
                Map.of("id", "b3", "type", "HEADING", "data", Map.of("text", "예금 금리 비교")),
                Map.of("id", "b4", "type", "RICH_TEXT", "data", Map.of("text", "비교 ".repeat(200)))));
        return metadata;
    }

    public static GeoContentRow row(Map<String, Object> metadata) {
        return new GeoContentRow(
                1L, "기준금리 전망", "rate-guide", "PUBLISHED",
                OffsetDateTime.parse("2026-12-20T09:00:00+09:00"),
                OffsetDateTime.parse("2026-12-26T09:00:00+09:00"),
                "author1", "홍길동", "ARTICLE", "아티클",
                metadata, null, null, null, null, null, null);
    }

    public static GeoContentSnapshot snapshot(Map<String, Object> metadata) {
        return GeoContentSnapshot.from(row(metadata));
    }
}
