package com.sunset.cms.author.site.geo.dto.response;

/** 인용 대시보드 일자별 집계. */
public record CitationDayStatResponse(String date, long checks, long citations, double rate) {
}
