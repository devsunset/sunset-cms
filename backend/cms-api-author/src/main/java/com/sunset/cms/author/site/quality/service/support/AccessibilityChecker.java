package com.sunset.cms.author.site.quality.service.support;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * AccessibilityChecker 클래스.
 *
 * 콘텐츠 블록 기준으로 접근성 문제를 찾는다. 공개 화면은 콘텐츠 제목이
 * h1이고 블록 제목이 h2부터 시작하므로, 제목 순서는 그 기준으로 본다.
 * 규칙: 이미지 대체 텍스트, 제목 순서·빈 제목, 링크 문구, 인라인 색 대비
 * (WCAG 2.1 AA 4.5:1), 표 머리글, 동영상 설명, 아코디언·탭 항목 이름.
 */
public final class AccessibilityChecker {

    private static final Set<String> VAGUE_LINK_TEXTS = Set.of(
            "여기", "여기를 클릭", "클릭", "클릭하세요", "자세히 보기", "자세히보기", "더보기", "더 보기",
            "링크", "이동", "바로가기", "확인", "보기",
            "here", "click here", "click", "more", "read more", "link", "go");
    private static final double MIN_CONTRAST = 4.5;
    private static final int ALT_TOO_LONG = 150;

    private AccessibilityChecker() {}

    public static List<QualityIssue> check(List<ContentBlocks.Block> blocks) {
        List<QualityIssue> issues = new ArrayList<>();
        HeadingTracker headings = new HeadingTracker(issues);
        Map<String, Set<String>> linkTextToUrls = new HashMap<>();
        for (ContentBlocks.Block block : blocks) {
            switch (block.type()) {
                case "HEADING" -> {
                    String text = block.text("text").trim();
                    int level = block.intValue("level", 2);
                    if (text.isEmpty()) {
                        issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_HEADING_EMPTY", null,
                                "제목 블록에 내용이 없습니다.",
                                "제목 문구를 입력하거나 빈 제목 블록을 삭제하세요."));
                    } else {
                        headings.add(block, level, text);
                    }
                }
                case "TITLE_BANNER" -> {
                    String title = block.text("title").trim();
                    if (!title.isEmpty()) {
                        headings.add(block, 2, title);
                    }
                }
                case "IMAGE" -> checkImageBlock(block, issues);
                case "GALLERY" -> {
                    checkBlockTitle(block, headings);
                    for (String line : BlockLinkExtractor.lines(block.text("items"))) {
                        String[] parts = line.split("\\|", 2);
                        String alt = parts.length > 1 ? parts[1].trim() : "";
                        if (alt.isEmpty()) {
                            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_IMAGE_ALT_MISSING",
                                    parts[0].trim(),
                                    "갤러리 이미지에 대체 텍스트가 없습니다.",
                                    "이미지 목록에서 \"주소 | 대체 텍스트\" 형식으로 이미지 내용을 설명하는 문구를 넣으세요."));
                        } else {
                            checkAltQuality(block, alt, issues);
                        }
                    }
                }
                case "RICH_TEXT" -> checkRichText(block, headings, linkTextToUrls, issues);
                case "CTA", "CARD", "BANNER", "FILE_DOWNLOAD" -> checkLinkLabel(block, linkTextToUrls, issues);
                case "QUICK_LINKS", "NOTICE_LIST" -> {
                    checkBlockTitle(block, headings);
                    for (String line : BlockLinkExtractor.lines(block.text("items"))) {
                        String[] parts = line.split("\\|", -1);
                        if (parts.length >= 3 && !parts[2].isBlank()) {
                            checkLinkText(block, parts[0].trim(), parts[2].trim(), linkTextToUrls, issues);
                        }
                    }
                }
                case "VIDEO" -> {
                    checkBlockTitle(block, headings);
                    if (block.text("title").isBlank() && block.text("caption").isBlank()) {
                        issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_VIDEO_DESCRIPTION_MISSING",
                                block.text("url"),
                                "동영상에 제목·설명이 없습니다.",
                                "동영상 제목이나 설명에 영상 내용을 적어, 재생하지 않아도 내용을 알 수 있게 하세요. 자막이 있는 영상인지도 확인하세요."));
                    }
                }
                case "TABLE" -> {
                    checkBlockTitle(block, headings);
                    List<String> rows = BlockLinkExtractor.lines(block.text("rows"));
                    if (!rows.isEmpty()) {
                        for (String cell : rows.get(0).split("\\|", -1)) {
                            if (cell.isBlank()) {
                                issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_TABLE_HEADER_EMPTY",
                                        rows.get(0),
                                        "표 첫 행(머리글)에 빈 셀이 있습니다.",
                                        "머리글 셀마다 열 내용을 설명하는 문구를 넣으세요. 화면 낭독기가 머리글로 셀을 읽습니다."));
                                break;
                            }
                        }
                    }
                }
                case "ACCORDION", "TABS" -> {
                    for (String line : BlockLinkExtractor.lines(block.text("items"))) {
                        String[] parts = line.split("\\|", 2);
                        if (parts[0].isBlank()) {
                            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_ITEM_LABEL_EMPTY", line,
                                    ("ACCORDION".equals(block.type()) ? "아코디언 질문" : "탭 이름") + "이 비어 있습니다.",
                                    "항목마다 내용을 알 수 있는 이름(질문·탭 이름)을 넣으세요."));
                        }
                    }
                }
                default -> checkBlockTitle(block, headings);
            }
        }
        for (Map.Entry<String, Set<String>> entry : linkTextToUrls.entrySet()) {
            if (entry.getValue().size() > 1) {
                issues.add(QualityIssue.warning(null, null, "A11Y_LINK_TEXT_DUPLICATED", entry.getKey(),
                        "같은 링크 문구(\"" + entry.getKey() + "\")가 서로 다른 주소 " + entry.getValue().size() + "곳으로 연결됩니다.",
                        "링크 문구만 보고도 목적지를 구분할 수 있게 문구를 다르게 적으세요."));
            }
        }
        return issues;
    }

    /** 단순 블록의 제목은 공개 화면에서 h3로 렌더링된다. */
    private static void checkBlockTitle(ContentBlocks.Block block, HeadingTracker headings) {
        String title = block.text("title").trim();
        if (!title.isEmpty()) {
            headings.add(block, 3, title);
        }
    }

    private static void checkImageBlock(ContentBlocks.Block block, List<QualityIssue> issues) {
        boolean hasWeb = block.longValue("webAssetId") != null || !block.text("webStorageUuid").isBlank();
        boolean hasMobile = block.longValue("mobileAssetId") != null || !block.text("mobileStorageUuid").isBlank();
        if (hasWeb && block.text("webAlt").isBlank() && block.text("alt").isBlank()) {
            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_IMAGE_ALT_MISSING", "웹 이미지",
                    "이미지에 대체 텍스트가 없습니다.",
                    "이미지 블록 설정에서 웹 대체 텍스트에 이미지 내용을 설명하는 문구를 넣으세요. 장식용 이미지라면 그 사실을 알 수 있게 비워 두는 대신 블록을 빼는 편이 낫습니다."));
        } else if (hasWeb) {
            checkAltQuality(block, firstNonBlank(block.text("webAlt"), block.text("alt")), issues);
        }
        if (hasMobile && block.text("mobileAlt").isBlank() && block.text("alt").isBlank()) {
            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_IMAGE_ALT_MISSING", "모바일 이미지",
                    "모바일 이미지에 대체 텍스트가 없습니다.",
                    "이미지 블록 설정에서 모바일 대체 텍스트를 넣으세요."));
        }
    }

    private static void checkAltQuality(ContentBlocks.Block block, String alt, List<QualityIssue> issues) {
        String trimmed = alt == null ? "" : alt.trim();
        if (trimmed.isEmpty()) {
            return;
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.matches(".*\\.(png|jpe?g|gif|webp|svg|bmp)$") || lower.startsWith("img_") || lower.startsWith("dsc")) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_IMAGE_ALT_FILENAME", trimmed,
                    "대체 텍스트가 파일 이름처럼 보입니다.",
                    "파일 이름 대신 이미지 내용을 설명하는 문구로 바꾸세요."));
        } else if (trimmed.length() > ALT_TOO_LONG) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_IMAGE_ALT_TOO_LONG", trimmed,
                    "대체 텍스트가 " + trimmed.length() + "자로 깁니다.",
                    "핵심만 간결하게 적고, 긴 설명은 본문이나 캡션으로 옮기세요."));
        } else if (trimmed.startsWith("이미지") || trimmed.startsWith("사진") || lower.startsWith("image of")) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_IMAGE_ALT_REDUNDANT", trimmed,
                    "대체 텍스트가 \"이미지/사진\"으로 시작합니다.",
                    "화면 낭독기가 이미 이미지임을 알려 주므로, 그 표현을 빼고 내용만 적으세요."));
        }
    }

    private static void checkRichText(
            ContentBlocks.Block block,
            HeadingTracker headings,
            Map<String, Set<String>> linkTextToUrls,
            List<QualityIssue> issues) {
        String html = block.text("html");
        for (HtmlScan.Heading heading : HtmlScan.headings(html)) {
            if (heading.text().isBlank()) {
                issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_HEADING_EMPTY", null,
                        "본문에 빈 제목(h" + heading.level() + ")이 있습니다.",
                        "제목 문구를 입력하거나 빈 제목을 삭제하세요."));
            } else if (heading.level() == 1) {
                issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_HEADING_H1_IN_BODY", heading.text(),
                        "본문에 h1 제목이 있습니다. 페이지 제목이 이미 h1입니다.",
                        "본문 제목은 h2부터 쓰세요."));
                headings.add(block, 2, heading.text());
            } else {
                headings.add(block, heading.level(), heading.text());
            }
        }
        for (HtmlScan.Image image : HtmlScan.images(html)) {
            if (!image.hasAltAttribute()) {
                issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_IMAGE_ALT_MISSING", image.src(),
                        "본문 이미지에 대체 텍스트(alt)가 없습니다.",
                        "이미지를 선택해 대체 텍스트를 넣으세요. 장식용이면 alt를 빈 값으로 두세요."));
            } else {
                checkAltQuality(block, image.alt(), issues);
            }
        }
        for (HtmlScan.Anchor anchor : HtmlScan.anchors(html)) {
            String label = firstNonBlank(anchor.text(), firstNonBlank(anchor.ariaLabel(), anchor.imageAlt()));
            if (anchor.href() == null || anchor.href().isBlank()) {
                continue;
            }
            if (label.isBlank()) {
                issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_LINK_TEXT_EMPTY", anchor.href(),
                        "링크에 문구가 없어 목적지를 알 수 없습니다.",
                        "링크 안에 목적지를 설명하는 문구를 넣으세요."));
            } else {
                checkLinkText(block, label, anchor.href(), linkTextToUrls, issues);
            }
        }
        for (HtmlScan.StyledText styled : HtmlScan.styledTexts(html)) {
            checkContrast(block, styled, issues);
        }
        int tables = HtmlScan.tablesWithoutHeader(html);
        for (int i = 0; i < tables; i++) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_TABLE_HEADER_MISSING", null,
                    "본문 표에 머리글 셀(th)이 없습니다.",
                    "첫 행을 머리글로 지정해 화면 낭독기가 열 의미를 읽을 수 있게 하세요."));
        }
    }

    private static void checkLinkLabel(
            ContentBlocks.Block block, Map<String, Set<String>> linkTextToUrls, List<QualityIssue> issues) {
        String href = block.text("href").trim();
        if (href.isEmpty()) {
            return;
        }
        String label = block.text("label").trim();
        if (label.isEmpty()) {
            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_LINK_TEXT_EMPTY", href,
                    "링크는 있는데 버튼 문구가 없습니다.",
                    "버튼 문구에 목적지를 설명하는 말을 넣으세요."));
            return;
        }
        checkLinkText(block, label, href, linkTextToUrls, issues);
    }

    private static void checkLinkText(
            ContentBlocks.Block block,
            String label,
            String url,
            Map<String, Set<String>> linkTextToUrls,
            List<QualityIssue> issues) {
        String normalized = label.trim().toLowerCase(Locale.ROOT);
        if (VAGUE_LINK_TEXTS.contains(normalized)) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_LINK_TEXT_VAGUE", label,
                    "링크 문구(\"" + label + "\")만으로는 목적지를 알 수 없습니다.",
                    "\"" + label + "\" 대신 목적지를 설명하는 문구로 바꾸세요. 예: \"요금 안내 보기\""));
        }
        if (normalized.startsWith("http://") || normalized.startsWith("https://") || normalized.startsWith("www.")) {
            issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_LINK_TEXT_URL", label,
                    "링크 문구가 주소 그대로입니다.",
                    "주소 대신 목적지를 설명하는 문구로 바꾸세요. 화면 낭독기가 주소를 한 글자씩 읽습니다."));
        }
        linkTextToUrls.computeIfAbsent(normalized, key -> new HashSet<>()).add(url.trim());
    }

    private static void checkContrast(ContentBlocks.Block block, HtmlScan.StyledText styled, List<QualityIssue> issues) {
        int[] foreground = parseColor(styled.color());
        int[] background = parseColor(styled.backgroundColor());
        if (foreground == null && background == null) {
            return;
        }
        // 한쪽만 지정되면 공개 화면 기본값(흰 배경·검은 글자)으로 본다.
        int[] fg = foreground == null ? new int[] {0, 0, 0} : foreground;
        int[] bg = background == null ? new int[] {255, 255, 255} : background;
        double ratio = contrastRatio(fg, bg);
        if (ratio < MIN_CONTRAST) {
            issues.add(QualityIssue.error(block.id(), block.type(), "A11Y_COLOR_CONTRAST_LOW",
                    (styled.color() == null ? "기본 글자색" : styled.color())
                            + " / " + (styled.backgroundColor() == null ? "흰 배경" : styled.backgroundColor()),
                    "글자색과 배경색의 대비가 " + String.format(Locale.ROOT, "%.2f", ratio)
                            + ":1로 기준(4.5:1)보다 낮습니다. 대상: \"" + abbreviate(styled.text()) + "\"",
                    "글자색을 더 진하게 하거나 배경색을 바꿔 대비 4.5:1 이상으로 맞추세요."));
        }
    }

    /** #rgb·#rrggbb·rgb()·기본 색 이름만 해석한다. 해석할 수 없으면 null. */
    static int[] parseColor(String value) {
        if (value == null) {
            return null;
        }
        String v = value.trim().toLowerCase(Locale.ROOT);
        Map<String, int[]> named = Map.ofEntries(
                Map.entry("black", new int[] {0, 0, 0}),
                Map.entry("white", new int[] {255, 255, 255}),
                Map.entry("red", new int[] {255, 0, 0}),
                Map.entry("green", new int[] {0, 128, 0}),
                Map.entry("blue", new int[] {0, 0, 255}),
                Map.entry("gray", new int[] {128, 128, 128}),
                Map.entry("grey", new int[] {128, 128, 128}),
                Map.entry("silver", new int[] {192, 192, 192}),
                Map.entry("yellow", new int[] {255, 255, 0}),
                Map.entry("orange", new int[] {255, 165, 0}),
                Map.entry("purple", new int[] {128, 0, 128}),
                Map.entry("pink", new int[] {255, 192, 203}),
                Map.entry("brown", new int[] {165, 42, 42}));
        if (named.containsKey(v)) {
            return named.get(v);
        }
        if (v.matches("#[0-9a-f]{3}")) {
            return new int[] {
                Integer.parseInt(v.substring(1, 2).repeat(2), 16),
                Integer.parseInt(v.substring(2, 3).repeat(2), 16),
                Integer.parseInt(v.substring(3, 4).repeat(2), 16)};
        }
        if (v.matches("#[0-9a-f]{6}")) {
            return new int[] {
                Integer.parseInt(v.substring(1, 3), 16),
                Integer.parseInt(v.substring(3, 5), 16),
                Integer.parseInt(v.substring(5, 7), 16)};
        }
        java.util.regex.Matcher rgb = java.util.regex.Pattern
                .compile("rgba?\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})")
                .matcher(v);
        if (rgb.find()) {
            return new int[] {
                Math.min(255, Integer.parseInt(rgb.group(1))),
                Math.min(255, Integer.parseInt(rgb.group(2))),
                Math.min(255, Integer.parseInt(rgb.group(3)))};
        }
        return null;
    }

    static double contrastRatio(int[] a, int[] b) {
        double la = relativeLuminance(a);
        double lb = relativeLuminance(b);
        double lighter = Math.max(la, lb);
        double darker = Math.min(la, lb);
        return (lighter + 0.05) / (darker + 0.05);
    }

    private static double relativeLuminance(int[] rgb) {
        double[] channels = new double[3];
        for (int i = 0; i < 3; i++) {
            double c = rgb[i] / 255.0;
            channels[i] = c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        }
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }

    private static String firstNonBlank(String first, String second) {
        return first != null && !first.isBlank() ? first.trim() : (second == null ? "" : second.trim());
    }

    private static String abbreviate(String text) {
        String trimmed = text == null ? "" : text.trim();
        return trimmed.length() <= 40 ? trimmed : trimmed.substring(0, 40) + "…";
    }

    /** 페이지 제목(h1) 다음부터 제목 단계가 건너뛰지 않는지 추적한다. */
    private static final class HeadingTracker {
        private final List<QualityIssue> issues;
        private int previousLevel = 1;
        private boolean seenAny = false;

        HeadingTracker(List<QualityIssue> issues) {
            this.issues = issues;
        }

        void add(ContentBlocks.Block block, int level, String text) {
            if (!seenAny && level > 2) {
                issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_HEADING_FIRST_LEVEL", text,
                        "첫 제목이 h" + level + "입니다. 페이지 제목(h1) 다음에는 h2가 와야 합니다.",
                        "첫 제목을 h2 단계로 바꾸세요."));
            } else if (level > previousLevel + 1) {
                issues.add(QualityIssue.warning(block.id(), block.type(), "A11Y_HEADING_LEVEL_SKIP", text,
                        "제목 단계가 h" + previousLevel + "에서 h" + level + "로 건너뜁니다.",
                        "중간 단계를 채우거나 이 제목을 h" + (previousLevel + 1) + "로 바꾸세요."));
            }
            previousLevel = level;
            seenAny = true;
        }
    }
}
