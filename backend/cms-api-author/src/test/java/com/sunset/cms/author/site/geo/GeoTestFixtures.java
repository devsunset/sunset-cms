package com.sunset.cms.author.site.geo;

import com.sunset.cms.author.site.geo.dto.response.GeoContentInternalResponse;
import com.sunset.cms.author.site.geo.service.support.GeoContentSnapshot;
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
                "category", "제품 가이드",
                "tags", List.of("설치", "사용법"),
                "language", "ko-KR"));
        page.put("seo", Map.of(
                "title", "2026년 제품 설치와 사용법 완벽 가이드",
                "description", "제품 설치 절차와 주요 사용법을 단계별로 정리했습니다. 자주 묻는 질문과 문제 해결 방법까지 확인하세요.",
                "keywords", List.of("제품 설치", "사용법"),
                "canonicalUrl", "https://example.com/contents/product-guide",
                "ogImage", "https://example.com/images/guide.png"));
        page.put("geo", Map.of(
                "aiSummary", "이 제품은 세 단계 설치 절차를 거치며, 설치 후 기본 설정을 마치면 바로 사용할 수 있습니다. "
                        + "문제가 생기면 재시작과 로그 확인으로 대부분 해결됩니다.",
                "faqSchema", List.of(
                        Map.of("question", "설치는 얼마나 걸리나요?", "answer", "약 10분 걸립니다."),
                        Map.of("question", "지원 운영체제는 무엇인가요?", "answer", "주요 운영체제를 모두 지원합니다."),
                        Map.of("question", "업데이트 주기는 어떻게 되나요?", "answer", "월 1회 정기 업데이트합니다.")),
                "llm", Map.of(
                        "aiKeyPoints", List.of("설치 세 단계", "설치 약 10분", "월 1회 업데이트"),
                        "aiEntities", List.of("제품", "설치 가이드"))));
        page.put("source", Map.of(
                "name", "공식 문서",
                "url", "https://example.com/docs"));
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("schemaVersion", 1);
        metadata.put("page", page);
        metadata.put("blocks", List.of(
                Map.of("id", "b1", "type", "HEADING", "data", Map.of("text", "설치 절차")),
                Map.of("id", "b2", "type", "RICH_TEXT", "data", Map.of("text", "본문 ".repeat(300))),
                Map.of("id", "b3", "type", "HEADING", "data", Map.of("text", "사용법 안내")),
                Map.of("id", "b4", "type", "RICH_TEXT", "data", Map.of("text", "안내 ".repeat(200)))));
        return metadata;
    }

    public static GeoContentInternalResponse row(Map<String, Object> metadata) {
        return new GeoContentInternalResponse(
                1L, "제품 가이드", "product-guide", "PUBLISHED",
                OffsetDateTime.parse("2026-12-20T09:00:00+09:00"),
                OffsetDateTime.parse("2026-12-26T09:00:00+09:00"),
                "author1", "홍길동", "ARTICLE", "아티클",
                metadata, null, null, null, null, null, null);
    }

    public static GeoContentSnapshot snapshot(Map<String, Object> metadata) {
        return GeoContentSnapshot.from(row(metadata));
    }
}
