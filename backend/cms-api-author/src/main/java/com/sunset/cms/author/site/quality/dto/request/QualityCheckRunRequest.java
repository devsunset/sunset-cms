package com.sunset.cms.author.site.quality.dto.request;

/**
 * QualityCheckRunRequest 레코드.
 *
 * 점검 실행 요청. 링크 검사에서 외부 링크까지 확인할지 선택한다
 * (접근성 점검에서는 무시한다). 비우면 외부 링크까지 확인한다.
 */
public record QualityCheckRunRequest(Boolean includeExternalLinks) {

    public boolean includeExternal() {
        return includeExternalLinks == null || includeExternalLinks;
    }
}
