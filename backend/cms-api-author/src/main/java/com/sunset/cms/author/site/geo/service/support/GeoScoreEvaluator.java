package com.sunset.cms.author.site.geo.service.support;

import com.sunset.cms.author.site.geo.dto.response.GeoScoreItemResponse;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.Faq;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.Source;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.View;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * GEO 점수 채점 규칙(총 100점). 규칙 변경 시 이 클래스와
 * docs/operations/geo-guide.md, 단위 테스트를 함께 고친다.
 *
 * <ul>
 *   <li>TITLE 10: 제목 존재와 길이(10~60자 만점)</li>
 *   <li>SUMMARY 20: AI 요약 길이(80자 이상 만점), SEO 설명은 부분 점수</li>
 *   <li>SOURCE 15: 인용 출처명+출처 URL(page.source)</li>
 *   <li>STRUCTURED_DATA 15: JSON-LD 유효성과 경고 수</li>
 *   <li>FAQ 10: 완성된 FAQ 쌍 수(3개 이상 만점)</li>
 *   <li>FRESHNESS 10: 수정일(없으면 발행일) 경과일(90일 이내 만점)</li>
 *   <li>CITABILITY 20: 핵심 포인트·엔터티·소제목 구조·본문 분량</li>
 * </ul>
 * 등급: A 85+, B 70+, C 55+, D 40+, F 그 미만.
 */
public final class GeoScoreEvaluator {

    public static final int MAX_SCORE = 100;
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private GeoScoreEvaluator() {
    }

    /** 채점 결과. */
    public record Result(int totalScore, int maxScore, String grade, List<GeoScoreItemResponse> items) {
    }

    public static Result evaluate(
            GeoContentSnapshot snapshot, GeoJsonLdBuilder.Result jsonLd, OffsetDateTime now) {
        View v = snapshot.view();
        List<GeoScoreItemResponse> items = new ArrayList<>();
        items.add(titleItem(snapshot, v));
        items.add(summaryItem(v));
        items.add(sourceItem(v.source()));
        items.add(structuredDataItem(jsonLd));
        items.add(faqItem(v));
        items.add(freshnessItem(snapshot, now));
        items.add(citabilityItem(v));
        int total = items.stream().mapToInt(GeoScoreItemResponse::score).sum();
        return new Result(total, MAX_SCORE, grade(total), items);
    }

    public static String grade(int totalScore) {
        if (totalScore >= 85) {
            return "A";
        }
        if (totalScore >= 70) {
            return "B";
        }
        if (totalScore >= 55) {
            return "C";
        }
        if (totalScore >= 40) {
            return "D";
        }
        return "F";
    }

    private static GeoScoreItemResponse titleItem(GeoContentSnapshot snapshot, View v) {
        String title = !v.seoTitle().isBlank() ? v.seoTitle() : nullToEmpty(snapshot.title());
        int len = title.length();
        int score;
        String guidance;
        if (len == 0) {
            score = 0;
            guidance = "검색·AI 인용에 쓰일 제목을 입력하세요.";
        } else if (len >= 10 && len <= 60) {
            score = 10;
            guidance = "현재 수준을 유지하세요.";
        } else if (len < 10) {
            score = 5;
            guidance = "제목이 짧습니다. 핵심 키워드를 포함해 10자 이상으로 늘리세요.";
        } else {
            score = 7;
            guidance = "제목이 깁니다. 60자 이내로 줄이면 인용·노출에 유리합니다.";
        }
        return new GeoScoreItemResponse("TITLE", "제목", score, 10,
                len == 0 ? "제목 없음" : "제목 " + len + "자", guidance);
    }

    private static GeoScoreItemResponse summaryItem(View v) {
        int aiLen = v.aiSummary().length();
        int seoLen = v.seoDescription().length();
        int score;
        String evidence;
        String guidance;
        if (aiLen >= 80) {
            score = 20;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "현재 수준을 유지하세요.";
        } else if (aiLen >= 30) {
            score = 14;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "AI 요약을 80자 이상으로 늘려 핵심 수치·결론을 포함하세요.";
        } else if (aiLen > 0) {
            score = 7;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "AI 요약이 너무 짧습니다. 80자 이상으로 작성하세요.";
        } else if (seoLen >= 50) {
            score = 11;
            evidence = "AI 요약 없음, SEO 설명 " + seoLen + "자";
            guidance = "SEO 설명과 별도로 AI 인용용 요약(aiSummary)을 작성하세요.";
        } else if (seoLen > 0) {
            score = 5;
            evidence = "AI 요약 없음, SEO 설명 " + seoLen + "자";
            guidance = "AI 요약(aiSummary)을 80자 이상으로 작성하세요.";
        } else {
            score = 0;
            evidence = "AI 요약·SEO 설명 없음";
            guidance = "AI 요약(aiSummary)을 80자 이상으로 작성하세요.";
        }
        return new GeoScoreItemResponse("SUMMARY", "요약", score, 20, evidence, guidance);
    }

    private static GeoScoreItemResponse sourceItem(Source source) {
        boolean hasSource = !source.name().isBlank();
        boolean hasUrl = !source.url().isBlank();
        int score = hasSource && hasUrl ? 15 : hasSource ? 10 : hasUrl ? 8 : 0;
        String evidence = "출처명 " + (hasSource ? "있음" : "없음")
                + ", 출처 URL " + (hasUrl ? "있음" : "없음");
        String guidance = score == 15
                ? "현재 수준을 유지하세요."
                : "인용 출처명과 출처 URL(page.source.name/url)을 모두 입력하세요.";
        return new GeoScoreItemResponse("SOURCE", "출처", score, 15, evidence, guidance);
    }

    private static GeoScoreItemResponse structuredDataItem(GeoJsonLdBuilder.Result jsonLd) {
        int warnings = jsonLd.warnings().size();
        int score = !jsonLd.valid() ? 0 : warnings == 0 ? 15 : warnings <= 2 ? 11 : 8;
        String evidence = "스키마 " + jsonLd.schemaType()
                + ", 유효 " + (jsonLd.valid() ? "예" : "아니오")
                + ", 경고 " + warnings + "건";
        String guidance = score == 15
                ? "현재 수준을 유지하세요."
                : "JSON-LD 미리보기의 경고를 해소하세요(설명·이미지·발행일·작성자·URL).";
        return new GeoScoreItemResponse("STRUCTURED_DATA", "구조화 데이터", score, 15, evidence, guidance);
    }

    private static GeoScoreItemResponse faqItem(View v) {
        long complete = v.faq().stream().filter(Faq::complete).count();
        int score = complete >= 3 ? 10 : complete >= 1 ? 6 : v.faq().isEmpty() ? 0 : 2;
        String evidence = "완성된 FAQ " + complete + "개 / 전체 " + v.faq().size() + "개";
        String guidance = score == 10
                ? "현재 수준을 유지하세요."
                : "자주 묻는 질문을 질문/답변 쌍으로 3개 이상 작성하세요.";
        return new GeoScoreItemResponse("FAQ", "FAQ", score, 10, evidence, guidance);
    }

    private static GeoScoreItemResponse freshnessItem(GeoContentSnapshot snapshot, OffsetDateTime now) {
        OffsetDateTime baseAt = snapshot.updatedAt() != null
                ? snapshot.updatedAt() : snapshot.publishedAt();
        if (baseAt == null) {
            return new GeoScoreItemResponse("FRESHNESS", "최신성", 0, 10,
                    "수정일·발행일 없음", "콘텐츠를 수정·발행하면 최신성이 측정됩니다.");
        }
        LocalDate base = baseAt.atZoneSameInstant(SEOUL).toLocalDate();
        String baseLabel = (snapshot.updatedAt() != null ? "수정일 " : "발행일 ") + base;
        long days = ChronoUnit.DAYS.between(base, now.atZoneSameInstant(SEOUL).toLocalDate());
        int score;
        String guidance;
        if (days < 0) {
            score = 0;
            guidance = "수정일이 미래입니다. 날짜를 확인하세요.";
        } else if (days <= 90) {
            score = 10;
            guidance = "현재 수준을 유지하세요.";
        } else if (days <= 180) {
            score = 7;
            guidance = "내용을 최신 상태로 갱신하세요.";
        } else if (days <= 365) {
            score = 4;
            guidance = "1년 가까이 지난 콘텐츠입니다. 갱신하거나 최신성 안내를 추가하세요.";
        } else {
            score = 1;
            guidance = "오래된 콘텐츠입니다. 최신 내용으로 교체하세요.";
        }
        return new GeoScoreItemResponse("FRESHNESS", "최신성", score, 10,
                baseLabel + ", " + days + "일 경과", guidance);
    }

    private static GeoScoreItemResponse citabilityItem(View v) {
        int keyPoints = v.aiKeyPoints().size();
        int entities = v.aiEntities().size();
        int headings = v.headings().size();
        int bodyLen = v.bodyText().length();
        int score = 0;
        score += keyPoints >= 3 ? 7 : keyPoints >= 1 ? 4 : 0;
        score += entities >= 1 ? 4 : 0;
        score += headings >= 2 ? 4 : headings == 1 ? 2 : 0;
        score += bodyLen >= 1000 ? 5 : bodyLen >= 400 ? 3 : bodyLen > 0 ? 1 : 0;
        String evidence = "핵심 포인트 " + keyPoints + "개, 엔터티 " + entities
                + "개, 소제목 " + headings + "개, 본문 " + bodyLen + "자";
        String guidance = score == 20
                ? "현재 수준을 유지하세요."
                : "핵심 포인트 3개 이상, 엔터티, 소제목 2개 이상, 본문 1,000자 이상을 갖추면 인용 가능성이 높아집니다.";
        return new GeoScoreItemResponse("CITABILITY", "인용 가능성", score, 20, evidence, guidance);
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s.trim();
    }
}
