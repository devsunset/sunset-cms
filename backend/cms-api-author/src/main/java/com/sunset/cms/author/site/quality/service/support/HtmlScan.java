package com.sunset.cms.author.site.quality.service.support;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * HtmlScan 클래스.
 *
 * RICH_TEXT 블록 HTML에서 점검에 필요한 요소(링크·이미지·제목·인라인 색상·표)만
 * 뽑아낸다. 편집기가 만든 정규화된 HTML을 전제로 한 가벼운 스캔이며,
 * 렌더링·새니타이즈는 공개 화면 쪽 규칙이 담당한다.
 */
public final class HtmlScan {

    private static final Pattern ANCHOR =
            Pattern.compile("<a\\b([^>]*)>(.*?)</a\\s*>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern IMAGE = Pattern.compile("<img\\b([^>]*)/?>", Pattern.CASE_INSENSITIVE);
    private static final Pattern HEADING =
            Pattern.compile("<h([1-6])\\b[^>]*>(.*?)</h\\1\\s*>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern STYLED =
            Pattern.compile("<([a-z][a-z0-9]*)\\b[^>]*\\bstyle\\s*=\\s*\"([^\"]*)\"[^>]*>(.*?)</\\1\\s*>",
                    Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern TABLE =
            Pattern.compile("<table\\b[^>]*>(.*?)</table\\s*>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern TAG = Pattern.compile("<[^>]+>");
    private static final int MAX_ITEMS = 500;

    private HtmlScan() {}

    public record Anchor(String href, String text, String ariaLabel, String imageAlt) {}

    public record Image(String src, boolean hasAltAttribute, String alt) {}

    public record Heading(int level, String text) {}

    public record StyledText(String color, String backgroundColor, String text) {}

    public static List<Anchor> anchors(String html) {
        List<Anchor> out = new ArrayList<>();
        if (html == null) {
            return out;
        }
        Matcher matcher = ANCHOR.matcher(html);
        while (matcher.find() && out.size() < MAX_ITEMS) {
            String attrs = matcher.group(1);
            String inner = matcher.group(2);
            String imageAlt = "";
            Matcher image = IMAGE.matcher(inner);
            if (image.find()) {
                imageAlt = attribute(image.group(1), "alt");
            }
            out.add(new Anchor(
                    attribute(attrs, "href"),
                    plainText(inner),
                    attribute(attrs, "aria-label"),
                    imageAlt == null ? "" : imageAlt));
        }
        return out;
    }

    public static List<Image> images(String html) {
        List<Image> out = new ArrayList<>();
        if (html == null) {
            return out;
        }
        Matcher matcher = IMAGE.matcher(html);
        while (matcher.find() && out.size() < MAX_ITEMS) {
            String attrs = matcher.group(1);
            String alt = attribute(attrs, "alt");
            out.add(new Image(attribute(attrs, "src"), alt != null, alt == null ? "" : alt));
        }
        return out;
    }

    public static List<Heading> headings(String html) {
        List<Heading> out = new ArrayList<>();
        if (html == null) {
            return out;
        }
        Matcher matcher = HEADING.matcher(html);
        while (matcher.find() && out.size() < MAX_ITEMS) {
            out.add(new Heading(Integer.parseInt(matcher.group(1)), plainText(matcher.group(2))));
        }
        return out;
    }

    /** 인라인 style에 글자색 또는 배경색이 지정된 요소. 중첩 요소는 바깥쪽부터 잡힌다. */
    public static List<StyledText> styledTexts(String html) {
        List<StyledText> out = new ArrayList<>();
        if (html == null) {
            return out;
        }
        Matcher matcher = STYLED.matcher(html);
        while (matcher.find() && out.size() < MAX_ITEMS) {
            String style = matcher.group(2).toLowerCase(Locale.ROOT);
            String color = styleValue(style, "color");
            String background = styleValue(style, "background-color");
            if (background == null) {
                background = styleValue(style, "background");
            }
            if (color == null && background == null) {
                continue;
            }
            String text = plainText(matcher.group(3));
            if (!text.isBlank()) {
                out.add(new StyledText(color, background, text));
            }
        }
        return out;
    }

    /** 머리글 셀(th)이 없는 표의 개수. */
    public static int tablesWithoutHeader(String html) {
        if (html == null) {
            return 0;
        }
        int count = 0;
        Matcher matcher = TABLE.matcher(html);
        while (matcher.find()) {
            if (!Pattern.compile("<th\\b", Pattern.CASE_INSENSITIVE).matcher(matcher.group(1)).find()) {
                count++;
            }
        }
        return count;
    }

    public static String plainText(String html) {
        if (html == null) {
            return "";
        }
        String text = TAG.matcher(html).replaceAll(" ");
        text = text.replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'");
        return text.replaceAll("\\s+", " ").trim();
    }

    private static String attribute(String attrs, String name) {
        if (attrs == null) {
            return null;
        }
        Matcher matcher = Pattern.compile(
                        "\\b" + Pattern.quote(name) + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')",
                        Pattern.CASE_INSENSITIVE)
                .matcher(attrs);
        if (!matcher.find()) {
            return null;
        }
        return matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
    }

    private static String styleValue(String style, String property) {
        Matcher matcher = Pattern.compile("(?:^|;)\\s*" + Pattern.quote(property) + "\\s*:\\s*([^;]+)")
                .matcher(style);
        if (!matcher.find()) {
            return null;
        }
        String value = matcher.group(1).trim();
        // background 단축 속성은 색상 토큰만 취한다(이미지·위치 값은 대비 계산 대상이 아니다).
        if ("background".equals(property)) {
            Matcher color = Pattern.compile("#[0-9a-f]{3,8}\\b|rgba?\\([^)]*\\)").matcher(value);
            return color.find() ? color.group() : null;
        }
        return value;
    }
}
