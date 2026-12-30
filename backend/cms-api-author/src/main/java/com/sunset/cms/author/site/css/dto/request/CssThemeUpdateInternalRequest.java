package com.sunset.cms.author.site.css.dto.request;

/** CSS 테마 수정 매퍼 입력. 해시는 서비스가 본문으로 계산해 넣는다. */
public record CssThemeUpdateInternalRequest(
        String name, String description, String cssBody, String contentHash) {}
