package com.sunset.cms.api.external.dto.response;

/** 외부 연동 API 콘텐츠 응답 계약. */
public record ExternalContentResponse(
        Long id,
        String title,
        String slug,
        String summary,
        String publishedAt) {
}
