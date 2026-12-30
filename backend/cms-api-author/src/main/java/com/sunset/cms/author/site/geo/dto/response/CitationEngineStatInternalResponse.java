package com.sunset.cms.author.site.geo.dto.response;

/** 대시보드 엔진별 집계 행. */
public record CitationEngineStatInternalResponse(String engine, Long checks, Long citations) {
}
