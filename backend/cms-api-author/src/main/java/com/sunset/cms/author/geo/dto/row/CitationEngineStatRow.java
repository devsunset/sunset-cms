package com.sunset.cms.author.geo.dto.row;

/** 대시보드 엔진별 집계 행. */
public record CitationEngineStatRow(String engine, Long checks, Long citations) {
}
