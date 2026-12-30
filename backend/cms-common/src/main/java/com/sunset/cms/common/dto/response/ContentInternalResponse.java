package com.sunset.cms.common.dto.response;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * ContentInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 ContentResponse로 변환해 내보낸다.
 */
public record ContentInternalResponse(
        Long id,
        String title,
        String slug,
        Map<String, Object> metadata,
        String status,
        String serviceStatus,
        String workflowStatus,
        String authorId,
        Long siteNodeId,
        Long contentTypeId,
        Integer version,
        LocalDateTime publishedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        String siteNodePath,
        String siteNodeNamePath,
        String serviceStatusActorUsername,
        String workflowStatusActorUsername,
        LocalDateTime expiresAt,
        LocalDateTime deletedAt,
        String deletedBy) {}
