package com.sunset.cms.author.site.geo.dto.response;

/** 대시보드 일자별 집계 행(date는 yyyy-MM-dd, Asia/Seoul 기준). */
public record CitationDayStatInternalResponse(String date, Long checks, Long citations) {
}
