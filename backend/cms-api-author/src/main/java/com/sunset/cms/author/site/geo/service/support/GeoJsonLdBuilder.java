package com.sunset.cms.author.site.geo.service.support;

import com.sunset.cms.author.site.geo.dto.response.GeoIssueResponse;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.Faq;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.View;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 콘텐츠 스냅샷에서 schema.org JSON-LD를 생성하는 순수 빌더.
 *
 * <p>스키마 타입 결정(공개 프론트 json-ld-builder와 동일 규칙):
 * {@code page.geo.schemaType} 명시값 → {@code page.meta.contentType} → 콘텐츠 유형 코드 순으로
 * NEWS/PRESS/NOTICE→NewsArticle, FAQ→FAQPage, HOWTO/GUIDE→HowTo, 그 외 Article.
 * FAQPage에 완성 FAQ가 없거나 HowTo 단계가 없으면 공개 출력과 같이 Article로 폴백한다.
 * Article 계열에 완성된 FAQ가 있으면 {@code @graph}에 FAQPage를 함께 넣는다
 * (공개 페이지 프론트 ContentJsonLd의 Article+FAQPage 토대와 동일 정책).
 * 필수 필드 누락은 warnings로 알리고, headline이 없거나 FAQPage/HowTo의
 * 본체(mainEntity/step)가 비면 valid=false다.</p>
 */
public final class GeoJsonLdBuilder {

    private GeoJsonLdBuilder() {
    }

    /** 빌드 결과. */
    public record Result(String schemaType, Map<String, Object> jsonLd, List<GeoIssueResponse> warnings, boolean valid) {
    }

    /**
     * @param siteBaseUrl SEO/GEO 설정의 siteBaseUrl(없으면 빈 문자열)
     * @param publisherName SEO/GEO 설정의 발행자명(없으면 빈 문자열)
     */
    public static Result build(GeoContentSnapshot snapshot, String siteBaseUrl, String publisherName) {
        View v = snapshot.view();
        List<GeoIssueResponse> warnings = new ArrayList<>();
        String schemaType = resolveSchemaType(snapshot, v);
        String headline = firstNonBlank(v.seoTitle(), snapshot.title());
        String description = firstNonBlank(v.seoDescription(), v.aiSummary());
        String url = resolveUrl(snapshot, v, siteBaseUrl);
        List<Faq> completeFaq = v.faq().stream().filter(Faq::complete).toList();

        if (headline.isBlank()) {
            warnings.add(warn("MISSING_HEADLINE", "제목(headline)이 없습니다. 콘텐츠 제목 또는 SEO 제목을 입력하세요."));
        }
        if (description.isBlank()) {
            warnings.add(warn("MISSING_DESCRIPTION", "설명(description)이 없습니다. SEO 설명 또는 AI 요약을 입력하세요."));
        }
        if (v.ogImage().isBlank()) {
            warnings.add(warn("MISSING_IMAGE", "대표 이미지(image)가 없습니다. OG 이미지를 설정하세요."));
        }
        if (snapshot.publishedAt() == null) {
            warnings.add(warn("MISSING_DATE_PUBLISHED", "발행일(datePublished)이 없습니다. 미발행 콘텐츠이거나 발행 시각이 비어 있습니다."));
        }
        if (snapshot.authorName() == null || snapshot.authorName().isBlank()) {
            warnings.add(warn("MISSING_AUTHOR", "작성자(author)가 없습니다. 콘텐츠 작성자를 지정하세요."));
        }
        if (url.isBlank()) {
            warnings.add(warn("MISSING_URL", "공개 URL을 만들 수 없습니다. canonical URL 또는 사이트 기본 URL(siteBaseUrl)과 slug를 설정하세요."));
        }
        if (!v.faq().isEmpty() && completeFaq.size() < v.faq().size()) {
            warnings.add(warn("FAQ_INCOMPLETE", "질문 또는 답변이 비어 있는 FAQ가 있어 JSON-LD에서 제외했습니다."));
        }

        // 공개 출력과 같은 폴백: 본체가 비면 Article로 대체하고 경고로 알린다.
        if ("FAQPage".equals(schemaType) && completeFaq.isEmpty()) {
            warnings.add(warn("FAQ_EMPTY",
                    "FAQPage인데 완성된 질문/답변 쌍이 없어 Article로 대체합니다."));
            schemaType = "Article";
        }
        if ("HowTo".equals(schemaType) && howToSteps(v).isEmpty()) {
            warnings.add(warn("HOWTO_STEPS_MISSING",
                    "HowTo 단계(step)를 만들 howToSteps·본문 소제목이 없어 Article로 대체합니다."));
            schemaType = "Article";
        }
        Map<String, Object> main = switch (schemaType) {
            case "FAQPage" -> faqPage(completeFaq);
            case "HowTo" -> howTo(snapshot, v, headline, description, warnings);
            default -> article(schemaType, snapshot, v, headline, description, url, publisherName);
        };

        boolean valid = !headline.isBlank();

        Map<String, Object> jsonLd = new LinkedHashMap<>();
        jsonLd.put("@context", "https://schema.org");
        if (!"FAQPage".equals(schemaType) && !completeFaq.isEmpty()) {
            jsonLd.put("@graph", List.of(main, faqPage(completeFaq)));
        } else {
            jsonLd.putAll(main);
        }
        return new Result(schemaType, jsonLd, warnings, valid);
    }

    static String resolveSchemaType(GeoContentSnapshot snapshot, View v) {
        // 명시 스키마 타입이 최우선이다(공개 프론트 selectSchemaType와 동일).
        String explicit = v.geoSchemaType() == null ? "" : v.geoSchemaType().trim();
        for (String type : List.of("Article", "NewsArticle", "FAQPage", "HowTo")) {
            if (type.equalsIgnoreCase(explicit)) {
                return type;
            }
        }
        String hint = firstNonBlank(v.metaContentType(), snapshot.contentTypeCode(),
                snapshot.contentTypeName()).toUpperCase(Locale.ROOT);
        if (hint.contains("NEWS") || hint.contains("PRESS") || hint.contains("NOTICE")
                || hint.contains("뉴스") || hint.contains("보도") || hint.contains("공지")) {
            return "NewsArticle";
        }
        if (hint.contains("FAQ") || hint.contains("QNA") || hint.contains("자주")) {
            return "FAQPage";
        }
        if (hint.contains("HOWTO") || hint.contains("HOW_TO") || hint.contains("HOW-TO")
                || hint.contains("GUIDE") || hint.contains("TUTORIAL")
                || hint.contains("가이드") || hint.contains("방법")) {
            return "HowTo";
        }
        return "Article";
    }

    /** HowTo 단계: geo.howToSteps 우선, 없으면 본문 소제목(name=text). */
    private static List<GeoMetadataReader.HowToStep> howToSteps(View v) {
        if (!v.howToSteps().isEmpty()) {
            return v.howToSteps();
        }
        List<String> headings = !v.headings().isEmpty() ? v.headings() : v.aiKeyPoints();
        return headings.stream()
                .map(h -> new GeoMetadataReader.HowToStep(h, h))
                .toList();
    }

    private static Map<String, Object> article(
            String schemaType, GeoContentSnapshot snapshot, View v,
            String headline, String description, String url, String publisherName) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("@type", schemaType);
        putIfPresent(m, "headline", headline);
        putIfPresent(m, "description", description);
        putIfPresent(m, "image", v.ogImage());
        if (snapshot.publishedAt() != null) {
            m.put("datePublished", snapshot.publishedAt().toString());
        }
        if (snapshot.updatedAt() != null) {
            m.put("dateModified", snapshot.updatedAt().toString());
        }
        if (snapshot.authorName() != null && !snapshot.authorName().isBlank()) {
            m.put("author", Map.of("@type", "Person", "name", snapshot.authorName()));
        }
        if (publisherName != null && !publisherName.isBlank()) {
            m.put("publisher", Map.of("@type", "Organization", "name", publisherName));
        }
        if (!url.isBlank()) {
            m.put("mainEntityOfPage", Map.of("@type", "WebPage", "@id", url));
            m.put("url", url);
        }
        List<String> keywords = !v.keywords().isEmpty() ? v.keywords() : v.tags();
        if (!keywords.isEmpty()) {
            m.put("keywords", String.join(", ", keywords));
        }
        putIfPresent(m, "inLanguage", v.language());
        putIfPresent(m, "articleSection", v.category());
        // 인용 출처는 근거로 연결한다(출처 URL이 있을 때만).
        putIfPresent(m, "isBasedOn", v.source().url());
        putIfPresent(m, "citation", v.source().url());
        return m;
    }

    private static Map<String, Object> faqPage(List<Faq> completeFaq) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("@type", "FAQPage");
        List<Map<String, Object>> entities = new ArrayList<>();
        for (Faq faq : completeFaq) {
            Map<String, Object> q = new LinkedHashMap<>();
            q.put("@type", "Question");
            q.put("name", faq.question());
            q.put("acceptedAnswer", Map.of("@type", "Answer", "text", faq.answer()));
            entities.add(q);
        }
        m.put("mainEntity", entities);
        return m;
    }

    private static Map<String, Object> howTo(
            GeoContentSnapshot snapshot, View v, String headline, String description,
            List<GeoIssueResponse> warnings) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("@type", "HowTo");
        putIfPresent(m, "name", headline);
        putIfPresent(m, "description", description);
        putIfPresent(m, "image", v.ogImage());
        List<GeoMetadataReader.HowToStep> steps = howToSteps(v);
        if (!steps.isEmpty()) {
            List<Map<String, Object>> stepList = new ArrayList<>();
            int position = 1;
            for (GeoMetadataReader.HowToStep step : steps) {
                Map<String, Object> s = new LinkedHashMap<>();
                s.put("@type", "HowToStep");
                s.put("position", position++);
                putIfPresent(s, "name", step.name());
                s.put("text", step.text());
                stepList.add(s);
            }
            m.put("step", stepList);
        }
        return m;
    }

    private static String resolveUrl(GeoContentSnapshot snapshot, View v, String siteBaseUrl) {
        if (!v.canonicalUrl().isBlank()) {
            return v.canonicalUrl();
        }
        String base = siteBaseUrl == null ? "" : siteBaseUrl.trim().replaceAll("/+$", "");
        String slug = snapshot.slug() == null ? "" : snapshot.slug().trim();
        if (!base.isBlank() && !slug.isBlank()) {
            return base + "/contents/" + slug.replaceAll("^/+", "");
        }
        return "";
    }

    private static GeoIssueResponse warn(String code, String message) {
        return new GeoIssueResponse(code, message, "WARN");
    }

    private static void putIfPresent(Map<String, Object> m, String key, String value) {
        if (value != null && !value.isBlank()) {
            m.put(key, value);
        }
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "";
    }
}
