package com.sunset.cms.author.geo.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 콘텐츠 {@code metadata} JSONB에서 GEO 평가에 필요한 값을 읽는 순수 유틸.
 *
 * <p>메타데이터 구조(프론트 content-metadata-skeleton/content-form 기준):
 * {@code {schemaVersion, page:{meta,seo,social,geo:{aiSummary,faqSchema,llm},
 * i18n,discovery,structuredData}, entities, contentAnalysis, analytics, blocks}}.
 * 금융 규칙 필드는 {@code page.financial}을 정식 위치로 한다. 폼 저장 시
 * {@code page}의 미지정 키는 보존되지만 {@code page.geo}는 폼 값으로
 * 통째로 교체되므로, geo 하위에 두면 다음 폼 저장에서 사라진다.
 * 하위 호환을 위해 {@code page.geo.financial}, {@code metadata.financial}도
 * 폴백으로 읽는다.</p>
 */
public final class GeoMetadataReader {

    private GeoMetadataReader() {
    }

    /** FAQ 질문/답변 쌍. */
    public record Faq(String question, String answer) {
        public boolean complete() {
            return !question.isBlank() && !answer.isBlank();
        }
    }

    /** 금융 콘텐츠 규칙 필드(page.financial). */
    public record Financial(
            boolean applicable,
            String source,
            String sourceUrl,
            String asOfDate,
            String disclaimer,
            String reviewStatus,
            String reviewedBy) {
    }

    /** GEO 평가용 메타데이터 뷰. 없는 값은 빈 문자열/빈 목록으로 정규화한다. */
    public record View(
            String seoTitle,
            String seoDescription,
            List<String> keywords,
            String canonicalUrl,
            String ogImage,
            String aiSummary,
            List<Faq> faq,
            List<String> aiKeyPoints,
            List<String> aiTopics,
            List<String> aiEntities,
            String searchIntent,
            String audience,
            String metaContentType,
            String category,
            List<String> tags,
            String language,
            boolean structuredDataPresent,
            Financial financial,
            String bodyText,
            List<String> headings,
            int blockCount) {
    }

    public static View read(Map<String, Object> metadata) {
        Map<String, Object> root = metadata == null ? Map.of() : metadata;
        Map<String, Object> page = asMap(root.get("page"));
        Map<String, Object> meta = asMap(page.get("meta"));
        Map<String, Object> seo = asMap(page.get("seo"));
        Map<String, Object> geo = asMap(page.get("geo"));
        Map<String, Object> llm = asMap(geo.get("llm"));
        Map<String, Object> social = asMap(page.get("social"));
        Map<String, Object> og = asMap(social.get("openGraph"));
        Map<String, Object> structured = asMap(page.get("structuredData"));

        String ogImage = firstNonBlank(str(og.get("og:image")), str(seo.get("ogImage")));
        List<Faq> faq = readFaq(geo.get("faqSchema"));
        Body body = readBody(root.get("blocks"));

        return new View(
                str(seo.get("title")),
                str(seo.get("description")),
                strList(seo.get("keywords")),
                str(seo.get("canonicalUrl")),
                ogImage,
                str(geo.get("aiSummary")),
                faq,
                strList(llm.get("aiKeyPoints")),
                strList(llm.get("aiTopics")),
                strList(llm.get("aiEntities")),
                str(llm.get("searchIntent")),
                str(llm.get("audience")),
                str(meta.get("contentType")),
                str(meta.get("category")),
                strList(meta.get("tags")),
                str(meta.get("language")),
                hasStructuredData(structured),
                readFinancial(root, page, geo),
                body.text(),
                body.headings(),
                body.blockCount());
    }

    private static Financial readFinancial(
            Map<String, Object> root, Map<String, Object> page, Map<String, Object> geo) {
        Map<String, Object> fin = asMap(page.get("financial"));
        if (fin.isEmpty()) {
            fin = asMap(geo.get("financial"));
        }
        if (fin.isEmpty()) {
            fin = asMap(root.get("financial"));
        }
        Object applicable = fin.get("applicable");
        boolean isApplicable = !(applicable instanceof Boolean b) || b;
        return new Financial(
                isApplicable,
                firstNonBlank(str(fin.get("source")), str(fin.get("sourceName"))),
                firstNonBlank(str(fin.get("sourceUrl")), str(fin.get("sourceURL"))),
                firstNonBlank(str(fin.get("asOfDate")), str(fin.get("baseDate"))),
                str(fin.get("disclaimer")),
                str(fin.get("reviewStatus")),
                str(fin.get("reviewedBy")));
    }

    private static List<Faq> readFaq(Object raw) {
        List<Faq> out = new ArrayList<>();
        if (raw instanceof List<?> list) {
            for (Object item : list) {
                Map<String, Object> m = asMap(item);
                String q = str(m.get("question"));
                String a = str(m.get("answer"));
                if (!q.isBlank() || !a.isBlank()) {
                    out.add(new Faq(q, a));
                }
            }
        }
        return out;
    }

    private record Body(String text, List<String> headings, int blockCount) {
    }

    /**
     * 블록 본문 텍스트 추출. 블록 형태는 {@code {id,type,data}}이며
     * HEADING/RICH_TEXT/QUOTE/LAYOUT_ROW 등 종류가 달라도 data 안의
     * 문자열 값을 재귀 수집해 길이·제목 구조를 근사한다.
     */
    private static Body readBody(Object rawBlocks) {
        if (!(rawBlocks instanceof List<?> blocks)) {
            return new Body("", List.of(), 0);
        }
        StringBuilder text = new StringBuilder();
        List<String> headings = new ArrayList<>();
        for (Object item : blocks) {
            collectBlock(asMap(item), text, headings);
        }
        return new Body(text.toString().trim(), headings, blocks.size());
    }

    private static void collectBlock(Map<String, Object> block, StringBuilder text, List<String> headings) {
        String type = str(block.get("type")).toUpperCase();
        Object data = block.get("data");
        StringBuilder blockText = new StringBuilder();
        collectText(data, blockText);
        String trimmed = blockText.toString().trim();
        if (trimmed.isEmpty()) {
            return;
        }
        if (type.contains("HEADING")) {
            headings.add(trimmed);
        }
        if (!text.isEmpty()) {
            text.append('\n');
        }
        text.append(trimmed);
    }

    private static void collectText(Object value, StringBuilder out) {
        if (value instanceof String s) {
            String plain = stripHtml(s).trim();
            if (!plain.isEmpty() && !isUrlLike(plain)) {
                if (!out.isEmpty()) {
                    out.append(' ');
                }
                out.append(plain);
            }
        } else if (value instanceof Map<?, ?> map) {
            for (Map.Entry<?, ?> e : map.entrySet()) {
                String key = String.valueOf(e.getKey()).toLowerCase();
                // 이미지 URL·ID·스타일 값은 본문 텍스트가 아니다.
                if (key.contains("url") || key.contains("src") || key.equals("id")
                        || key.contains("color") || key.contains("style") || key.contains("align")) {
                    continue;
                }
                collectText(e.getValue(), out);
            }
        } else if (value instanceof List<?> list) {
            for (Object item : list) {
                // 중첩 블록(LAYOUT_ROW children 등)은 블록 단위로 다시 읽는다.
                Map<String, Object> asBlock = asMap(item);
                if (asBlock.containsKey("type") && asBlock.containsKey("data")) {
                    StringBuilder nested = new StringBuilder();
                    collectText(asBlock.get("data"), nested);
                    if (!nested.isEmpty()) {
                        if (!out.isEmpty()) {
                            out.append(' ');
                        }
                        out.append(nested);
                    }
                } else {
                    collectText(item, out);
                }
            }
        }
    }

    private static boolean hasStructuredData(Map<String, Object> structured) {
        if (structured.isEmpty()) {
            return false;
        }
        Object graph = structured.get("@graph");
        if (graph instanceof List<?> list) {
            return !list.isEmpty();
        }
        return structured.containsKey("@type");
    }

    static String stripHtml(String raw) {
        return raw.replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ");
    }

    private static boolean isUrlLike(String s) {
        String lower = s.toLowerCase();
        return lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("data:");
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> asMap(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    static String str(Object value) {
        return value instanceof String s ? s.trim() : "";
    }

    static List<String> strList(Object value) {
        List<String> out = new ArrayList<>();
        if (value instanceof List<?> list) {
            for (Object item : list) {
                String s = str(item);
                if (!s.isBlank()) {
                    out.add(s);
                }
            }
        } else if (value instanceof String s && !s.isBlank()) {
            for (String part : s.split(",")) {
                if (!part.isBlank()) {
                    out.add(part.trim());
                }
            }
        }
        return out;
    }

    static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return "";
    }
}
