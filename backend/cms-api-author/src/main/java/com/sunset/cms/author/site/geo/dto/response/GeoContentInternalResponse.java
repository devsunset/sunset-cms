package com.sunset.cms.author.site.geo.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * 콘텐츠 마스터 + 활성 리비전 + 유형 + 작성자 조인 행.
 * 평가 대상 스냅샷은 활성 리비전이 있으면 리비전, 없으면 마스터다.
 */
public record GeoContentInternalResponse(
        Long contentId,
        String title,
        String slug,
        String serviceStatus,
        OffsetDateTime publishedAt,
        OffsetDateTime masterUpdatedAt,
        String authorId,
        String authorName,
        String contentTypeCode,
        String contentTypeName,
        Map<String, Object> masterMetadata,
        Long revisionId,
        String revisionTitle,
        String revisionSlug,
        String workflowStatus,
        Map<String, Object> revisionMetadata,
        OffsetDateTime revisionUpdatedAt) {
}
