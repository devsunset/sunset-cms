package com.sunset.cms.author.geo.service;

import com.sunset.cms.author.geo.dto.response.GeoResponses.ScoreItem;
import com.sunset.cms.author.geo.service.GeoMetadataReader.Faq;
import com.sunset.cms.author.geo.service.GeoMetadataReader.Financial;
import com.sunset.cms.author.geo.service.GeoMetadataReader.View;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * GEO 점수 채점 규칙(총 100점). 규칙 변경 시 이 클래스와
 * docs/operations/geo-guide.md, 단위 테스트를 함께 고친다.
 *
 * <ul>
 *   <li>TITLE 10: 제목 존재와 길이(10~60자 만점)</li>
 *   <li>SUMMARY 15: AI 요약 길이(80자 이상 만점), SEO 설명은 부분 점수</li>
 *   <li>SOURCE 15: 금융 출처명+출처 URL</li>
 *   <li>STRUCTURED_DATA 15: JSON-LD 유효성과 경고 수</li>
 *   <li>FAQ 10: 완성된 FAQ 쌍 수(3개 이상 만점)</li>
 *   <li>FRESHNESS 10: 기준일(없으면 수정일) 경과일(90일 이내 만점)</li>
 *   <li>CITABILITY 15: 핵심 포인트·엔터티·소제목 구조·본문 분량</li>
 *   <li>DISCLAIMER 10: 면책 문구 명시 여부</li>
 * </ul>
 * 등급: A 85+, B 70+, C 55+, D 40+, F 그 미만.
 */
public final class GeoScoreEvaluator {

    public static final int MAX_SCORE = 100;
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private GeoScoreEvaluator() {
    }

    /** 채점 결과. */
    public record Result(int totalScore, int maxScore, String grade, List<ScoreItem> items) {
    }

    public static Result evaluate(
            GeoContentSnapshot snapshot, GeoJsonLdBuilder.Result jsonLd, OffsetDateTime now) {
        View v = snapshot.view();
        List<ScoreItem> items = new ArrayList<>();
        items.add(titleItem(snapshot, v));
        items.add(summaryItem(v));
        items.add(sourceItem(v.financial()));
        items.add(structuredDataItem(jsonLd));
        items.add(faqItem(v));
        items.add(freshnessItem(snapshot, v, now));
        items.add(citabilityItem(v));
        items.add(disclaimerItem(v));
        int total = items.stream().mapToInt(ScoreItem::score).sum();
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

    private static ScoreItem titleItem(GeoContentSnapshot snapshot, View v) {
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
        return new ScoreItem("TITLE", "제목", score, 10,
                len == 0 ? "제목 없음" : "제목 " + len + "자", guidance);
    }

    private static ScoreItem summaryItem(View v) {
        int aiLen = v.aiSummary().length();
        int seoLen = v.seoDescription().length();
        int score;
        String evidence;
        String guidance;
        if (aiLen >= 80) {
            score = 15;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "현재 수준을 유지하세요.";
        } else if (aiLen >= 30) {
            score = 10;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "AI 요약을 80자 이상으로 늘려 핵심 수치·결론을 포함하세요.";
        } else if (aiLen > 0) {
            score = 5;
            evidence = "AI 요약 " + aiLen + "자";
            guidance = "AI 요약이 너무 짧습니다. 80자 이상으로 작성하세요.";
        } else if (seoLen >= 50) {
            score = 8;
            evidence = "AI 요약 없음, SEO 설명 " + seoLen + "자";
            guidance = "SEO 설명과 별도로 AI 인용용 요약(aiSummary)을 작성하세요.";
        } else if (seoLen > 0) {
            score = 4;
            evidence = "AI 요약 없음, SEO 설명 " + seoLen + "자";
            guidance = "AI 요약(aiSummary)을 80자 이상으로 작성하세요.";
        } else {
            score = 0;
            evidence = "AI 요약·SEO 설명 없음";
            guidance = "AI 요약(aiSummary)을 80자 이상으로 작성하세요.";
        }
        return new ScoreItem("SUMMARY", "요약", score, 15, evidence, guidance);
    }

    private static ScoreItem sourceItem(Financial f) {
        boolean hasSource = !f.source().isBlank();
        boolean hasUrl = !f.sourceUrl().isBlank();
        int score = hasSource && hasUrl ? 15 : hasSource ? 10 : hasUrl ? 8 : 0;
        String evidence = "출처명 " + (hasSource ? "있음" : "없음")
                + ", 출처 URL " + (hasUrl ? "있음" : "없음");
        String guidance = score == 15
                ? "현재 수준을 유지하세요."
                : "금융 수치의 출처명과 출처 URL(page.financial.source/sourceUrl)을 모두 입력하세요.";
        return new ScoreItem("SOURCE", "출처", score, 15, evidence, guidance);
    }

    private static ScoreItem structuredDataItem(GeoJsonLdBuilder.Result jsonLd) {
        int warnings = jsonLd.warnings().size();
        int score = !jsonLd.valid() ? 0 : warnings == 0 ? 15 : warnings <= 2 ? 11 : 8;
        String evidence = "스키마 " + jsonLd.schemaType()
                + ", 유효 " + (jsonLd.valid() ? "예" : "아니오")
                + ", 경고 " + warnings + "건";
        String guidance = score == 15
                ? "현재 수준을 유지하세요."
                : "JSON-LD 미리보기의 경고를 해소하세요(설명·이미지·발행일·작성자·URL).";
        return new ScoreItem("STRUCTURED_DATA", "구조화 데이터", score, 15, evidence, guidance);
    }

    private static ScoreItem faqItem(View v) {
        long complete = v.faq().stream().filter(Faq::complete).count();
        int score = complete >= 3 ? 10 : complete >= 1 ? 6 : v.faq().isEmpty() ? 0 : 2;
        String evidence = "완성된 FAQ " + complete + "개 / 전체 " + v.faq().size() + "개";
        String guidance = score == 10
                ? "현재 수준을 유지하세요."
                : "자주 묻는 질문을 질문/답변 쌍으로 3개 이상 작성하세요.";
        return new ScoreItem("FAQ", "FAQ", score, 10, evidence, guidance);
    }

    private static ScoreItem freshnessItem(GeoContentSnapshot snapshot, View v, OffsetDateTime now) {
        LocalDate asOf = parseDate(v.financial().asOfDate());
        LocalDate base;
        String baseLabel;
        if (asOf != null) {
            base = asOf;
            baseLabel = "기준일 " + asOf;
        } else if (snapshot.updatedAt() != null) {
            base = snapshot.updatedAt().atZoneSameInstant(SEOUL).toLocalDate();
            baseLabel = "기준일 없음, 수정일 " + base;
        } else {
            return new ScoreItem("FRESHNESS", "최신성", 0, 10,
                    "기준일·수정일 없음", "금융 기준일(page.financial.asOfDate)을 입력하세요.");
        }
        long days = ChronoUnit.DAYS.between(base, now.atZoneSameInstant(SEOUL).toLocalDate());
        int score;
        String guidance;
        if (days < 0) {
            score = 0;
            guidance = "기준일이 미래입니다. 실제 데이터 기준일로 고치세요.";
        } else if (days <= 90) {
            score = 10;
            guidance = asOf != null ? "현재 수준을 유지하세요."
                    : "수정일 기준입니다. 금융 기준일(page.financial.asOfDate)을 명시하세요.";
            if (asOf == null) {
                score = 7;
            }
        } else if (days <= 180) {
            score = 7;
            guidance = "데이터를 최신 기준으로 갱신하고 기준일을 업데이트하세요.";
        } else if (days <= 365) {
            score = 4;
            guidance = "1년 가까이 지난 데이터입니다. 갱신하거나 최신성 안내를 추가하세요.";
        } else {
            score = 1;
            guidance = "오래된 데이터입니다. 최신 수치로 교체하세요.";
        }
        return new ScoreItem("FRESHNESS", "최신성", score, 10,
                baseLabel + ", " + days + "일 경과", guidance);
    }

    private static ScoreItem citabilityItem(View v) {
        int keyPoints = v.aiKeyPoints().size();
        int entities = v.aiEntities().size();
        int headings = v.headings().size();
        int bodyLen = v.bodyText().length();
        int score = 0;
        score += keyPoints >= 3 ? 5 : keyPoints >= 1 ? 3 : 0;
        score += entities >= 1 ? 3 : 0;
        score += headings >= 2 ? 3 : headings == 1 ? 1 : 0;
        score += bodyLen >= 1000 ? 4 : bodyLen >= 400 ? 2 : bodyLen > 0 ? 1 : 0;
        String evidence = "핵심 포인트 " + keyPoints + "개, 엔터티 " + entities
                + "개, 소제목 " + headings + "개, 본문 " + bodyLen + "자";
        String guidance = score == 15
                ? "현재 수준을 유지하세요."
                : "핵심 포인트 3개 이상, 엔터티, 소제목 2개 이상, 본문 1,000자 이상을 갖추면 인용 가능성이 높아집니다.";
        return new ScoreItem("CITABILITY", "인용 가능성", score, 15, evidence, guidance);
    }

    private static ScoreItem disclaimerItem(View v) {
        String disclaimer = v.financial().disclaimer();
        boolean bodyHas = hasDisclaimerPattern(v.bodyText());
        int score;
        String evidence;
        String guidance;
        if (disclaimer.length() >= 20) {
            score = 10;
            evidence = "면책 문구 명시 " + disclaimer.length() + "자";
            guidance = "현재 수준을 유지하세요.";
        } else if (!disclaimer.isBlank()) {
            score = 6;
            evidence = "면책 문구 명시 " + disclaimer.length() + "자(짧음)";
            guidance = "면책 문구를 20자 이상으로 구체화하세요.";
        } else if (bodyHas) {
            score = 5;
            evidence = "본문에 면책성 문구 있음, 전용 필드 없음";
            guidance = "면책 문구를 page.financial.disclaimer에도 명시하세요.";
        } else {
            score = 0;
            evidence = "면책 문구 없음";
            guidance = "투자 유의·면책 문구(page.financial.disclaimer)를 입력하세요.";
        }
        return new ScoreItem("DISCLAIMER", "면책", score, 10, evidence, guidance);
    }

    /** 본문 면책성 문구 패턴(전용 필드가 없을 때의 보조 판정). */
    public static boolean hasDisclaimerPattern(String bodyText) {
        if (bodyText == null || bodyText.isBlank()) {
            return false;
        }
        return bodyText.contains("면책")
                || (bodyText.contains("투자") && (bodyText.contains("책임")
                        || bodyText.contains("유의") || bodyText.contains("손실")));
    }

    /** yyyy-MM-dd 또는 ISO 일시 문자열을 날짜로 읽는다. 실패 시 null. */
    public static LocalDate parseDate(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim();
        try {
            return LocalDate.parse(s.substring(0, Math.min(10, s.length())));
        } catch (DateTimeParseException | IndexOutOfBoundsException e) {
            return null;
        }
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s.trim();
    }
}
