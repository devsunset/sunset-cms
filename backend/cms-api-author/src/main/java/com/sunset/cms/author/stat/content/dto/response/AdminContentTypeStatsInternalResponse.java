package com.sunset.cms.author.stat.content.dto.response;



/**
 * AdminContentTypeStatsInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminContentTypeStatsResponse로 변환해 내보낸다.
 */
public record AdminContentTypeStatsInternalResponse(
        String templateLabel,
        Long createdCount,
        Long publishedCount,
        Long pendingCount) {}
