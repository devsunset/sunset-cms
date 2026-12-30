package com.sunset.cms.author.site.geo.dto.response;

/** 인용 CSV 가져오기 행 오류. */
public record CitationImportErrorResponse(int line, String message) {
}
