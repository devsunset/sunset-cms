package com.sunset.cms.author.site.geo.dto.response;

/** 인용 대시보드 엔진별 집계. */
public record CitationEngineStatResponse(String engine, long checks, long citations, double rate) {
}
