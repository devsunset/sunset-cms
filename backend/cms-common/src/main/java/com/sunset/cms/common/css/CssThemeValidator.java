package com.sunset.cms.common.css;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * CSS 테마 본문의 보안 검증과 해시 계산을 한곳에서 담당한다.
 *
 * <p>차단 대상은 외부 {@code @import}, {@code url(javascript:)} 계열 스크립트 URL,
 * 구형 IE {@code expression()}, {@code behavior}, {@code -moz-binding}이다.
 * 주석·CSS 이스케이프({@code @\69 mport})·탭 끼워 넣기 같은 우회를 막기 위해
 * 검사 전에 주석을 지우고 이스케이프를 풀어낸 사본으로 패턴을 찾으며,
 * 오류는 원본 기준 줄 번호와 쉬운 설명으로 돌려준다.
 */
public final class CssThemeValidator {

    /** CSS 본문 최대 크기(512KB, UTF-8 바이트 기준). DB 체크 제약과 같은 값이다. */
    public static final int MAX_CSS_BYTES = 512 * 1024;

    private static final Pattern EXTERNAL_IMPORT = Pattern.compile(
            "@import\\s*(?:url\\(\\s*)?[\"']?\\s*(?:[a-z][a-z0-9+.-]*:|//|/\\\\|\\\\\\\\)");
    private static final Pattern SCRIPT_URL = Pattern.compile(
            "url\\(\\s*[\"']?\\s*(?:javascript|vbscript|livescript|mocha)\\s*:");
    private static final Pattern DATA_URL = Pattern.compile(
            "url\\(\\s*[\"']?\\s*data\\s*:\\s*(?!image/(?:png|jpe?g|gif|webp|svg\\+xml|x-icon|bmp)\\s*[;,])");
    private static final Pattern EXPRESSION = Pattern.compile("expression\\s*\\(");
    private static final Pattern BEHAVIOR = Pattern.compile("(?:^|[;{])\\s*[*_]?behavior\\s*:");
    private static final Pattern MOZ_BINDING = Pattern.compile("-moz-binding");
    private static final Pattern HTML_BREAKOUT = Pattern.compile("</\\s*style|<\\s*script");

    private CssThemeValidator() {}

    /** 검증 오류 목록을 반환한다. 비어 있으면 저장·적용할 수 있는 CSS다. */
    public static List<CssThemeValidationError> validate(String cssBody) {
        List<CssThemeValidationError> errors = new ArrayList<>();
        if (cssBody == null || cssBody.isBlank()) {
            errors.add(new CssThemeValidationError(1, "CSS 내용이 비어 있습니다. 적용할 스타일을 입력해 주세요."));
            return errors;
        }
        int byteSize = cssBody.getBytes(StandardCharsets.UTF_8).length;
        if (byteSize > MAX_CSS_BYTES) {
            errors.add(new CssThemeValidationError(1,
                    "CSS가 너무 큽니다. 현재 " + (byteSize / 1024) + "KB이며 최대 512KB까지 저장할 수 있습니다. "
                            + "사용하지 않는 스타일을 지우거나 테마를 나눠 주세요."));
            return errors;
        }
        String normalized = normalize(cssBody).toLowerCase(Locale.ROOT);
        // 공백 없는 @import"..."와 탭·제어문자를 끼운 주소도 브라우저가 외부 주소로 해석하므로
        // 제어문자를 제거한 사본에서 검사한다.
        collectCompact(errors, normalized, EXTERNAL_IMPORT,
                "외부 CSS 파일을 불러오는 @import는 사용할 수 없습니다. 필요한 스타일을 이 테마 안에 직접 붙여 넣어 주세요.");
        // 브라우저 URL 해석은 탭·줄바꿈을 지우므로, 그 문자를 제거한 사본에서도 스크립트 URL을 찾는다.
        collectCompact(errors, normalized, SCRIPT_URL,
                "url() 안에 javascript: 같은 스크립트 주소는 사용할 수 없습니다. 이미지 주소나 색상 값으로 바꿔 주세요.");
        collectCompact(errors, normalized, DATA_URL,
                "url() 안의 data: 주소는 이미지(data:image/...)만 사용할 수 있습니다.");
        collect(errors, normalized, EXPRESSION,
                "expression()은 옛 브라우저에서 스크립트를 실행하는 구문이라 사용할 수 없습니다. 일반 CSS 값으로 바꿔 주세요.");
        collect(errors, normalized, BEHAVIOR,
                "behavior 속성은 옛 브라우저에서 스크립트를 불러오는 구문이라 사용할 수 없습니다. 해당 줄을 지워 주세요.");
        collect(errors, normalized, MOZ_BINDING,
                "-moz-binding은 스크립트를 연결하는 구문이라 사용할 수 없습니다. 해당 줄을 지워 주세요.");
        collect(errors, normalized, HTML_BREAKOUT,
                "CSS 안에 </style>나 <script> 같은 HTML 태그는 넣을 수 없습니다. 해당 줄을 지워 주세요.");
        errors.sort((a, b) -> Integer.compare(a.line(), b.line()));
        return errors;
    }

    /** CSS 본문의 SHA-256 해시(16진수). 해시 URL·캐시 무효화 기준값이다. */
    public static String contentHash(String cssBody) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(cssBody.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    private static void collect(List<CssThemeValidationError> errors, String text, Pattern pattern, String message) {
        Matcher matcher = pattern.matcher(text);
        while (matcher.find()) {
            int line = lineOf(text, matcher.start());
            errors.add(new CssThemeValidationError(line, line + "번째 줄: " + message));
        }
    }

    /** 탭·줄바꿈을 제거한 사본에서 찾되, 줄 번호는 원본 위치로 환산한다. */
    private static void collectCompact(
            List<CssThemeValidationError> errors, String text, Pattern pattern, String message) {
        StringBuilder compact = new StringBuilder(text.length());
        List<Integer> originIndex = new ArrayList<>(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c <= 0x20 || c == 0x7F) {
                continue;
            }
            compact.append(c);
            originIndex.add(i);
        }
        Matcher matcher = pattern.matcher(compact);
        while (matcher.find()) {
            int line = lineOf(text, originIndex.get(matcher.start()));
            errors.add(new CssThemeValidationError(line, line + "번째 줄: " + message));
        }
    }

    private static int lineOf(String text, int index) {
        int line = 1;
        for (int i = 0; i < index && i < text.length(); i++) {
            if (text.charAt(i) == '\n') {
                line++;
            }
        }
        return line;
    }

    /**
     * 검사 사본을 만든다: 주석은 공백으로 지우고(줄바꿈 유지) CSS 이스케이프를 원래 문자로 푼다.
     * 줄 번호가 원본과 어긋나지 않도록 줄바꿈 수는 그대로 유지한다.
     */
    static String normalize(String cssBody) {
        StringBuilder out = new StringBuilder(cssBody.length());
        int i = 0;
        char quote = 0;
        while (i < cssBody.length()) {
            char c = cssBody.charAt(i);
            if (quote == 0 && c == '/' && i + 1 < cssBody.length() && cssBody.charAt(i + 1) == '*') {
                int end = cssBody.indexOf("*/", i + 2);
                int stop = end < 0 ? cssBody.length() : end + 2;
                for (int j = i; j < stop; j++) {
                    out.append(cssBody.charAt(j) == '\n' ? '\n' : ' ');
                }
                i = stop;
            } else if (c == '\\' && i + 1 < cssBody.length()) {
                i = appendEscape(cssBody, i, out);
            } else {
                if (quote == 0 && (c == '"' || c == '\'')) {
                    quote = c;
                } else if (quote == c) {
                    quote = 0;
                }
                out.append(c);
                i++;
            }
        }
        return out.toString();
    }

    /** 이스케이프 한 건을 풀어 out에 붙이고 다음 읽기 위치를 반환한다. */
    private static int appendEscape(String cssBody, int slashIndex, StringBuilder out) {
        int i = slashIndex + 1;
        char next = cssBody.charAt(i);
        if (next == '\n' || next == '\r' || next == '\f') {
            // 문자열 줄바꿈 이스케이프: 줄 번호 유지를 위해 줄바꿈만 남긴다.
            out.append('\n');
            if (next == '\r' && i + 1 < cssBody.length() && cssBody.charAt(i + 1) == '\n') {
                return i + 2;
            }
            return i + 1;
        }
        if (isHex(next)) {
            int start = i;
            while (i < cssBody.length() && i - start < 6 && isHex(cssBody.charAt(i))) {
                i++;
            }
            int codePoint = Integer.parseInt(cssBody.substring(start, i), 16);
            if (i < cssBody.length() && isCssWhitespace(cssBody.charAt(i))) {
                if (cssBody.charAt(i) == '\n' || cssBody.charAt(i) == '\r') {
                    out.append('\n');
                }
                if (cssBody.charAt(i) == '\r' && i + 1 < cssBody.length() && cssBody.charAt(i + 1) == '\n') {
                    i++;
                }
                i++;
            }
            boolean invalid = codePoint == 0 || codePoint > 0x10FFFF
                    || (codePoint >= 0xD800 && codePoint <= 0xDFFF);
            out.appendCodePoint(invalid ? 0xFFFD : codePoint);
            return i;
        }
        out.append(next);
        return i + 1;
    }

    private static boolean isHex(char c) {
        return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
    }

    private static boolean isCssWhitespace(char c) {
        return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f';
    }
}
