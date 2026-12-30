package com.sunset.cms.author.site.css.dto.request;

/** CSS 테마 등록 매퍼 입력. 해시와 확정된 출처(source)는 서비스가 계산·검증해 넣는다. */
public record CssThemeInsertInternalRequest(
        String name, String description, String cssBody, String contentHash, String source) {}
