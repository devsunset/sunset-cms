package com.sunset.cms.author.stat.content.usage.dto.response;



/**
 * AdminContentUsageTopContentInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminContentUsageTopContentResponse로 변환해 내보낸다.
 */
public record AdminContentUsageTopContentInternalResponse(
        Long contentId,
        String contentTitle,
        Long totalViews,
        Long averageViewsPerDay) {}
