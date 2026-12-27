package com.sunset.cms.infra.security;

import org.jsoup.Jsoup;
import org.jsoup.parser.Parser;
import org.jsoup.safety.Safelist;

/**
 * HtmlBodySanitizer 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public final class HtmlBodySanitizer {

    private static final Safelist BODY_SAFELIST = Safelist.relaxed()
            // allow common safe attributes for links
            .addAttributes("a", "href", "title")
            // keep basic formatting spans but do not allow style (XSS vector)
            .addTags("span");

    private HtmlBodySanitizer() {
    }

    public static String sanitize(String rawHtml) {
        if (rawHtml == null || rawHtml.isBlank()) {
            return rawHtml;
        }
        String unescaped = rawHtml;
        for (int i = 0; i < 3; i++) {
            String next = Parser.unescapeEntities(unescaped, false);
            if (next.equals(unescaped)) {
                break;
            }
            unescaped = next;
        }
        return Jsoup.clean(unescaped, BODY_SAFELIST);
    }
}

