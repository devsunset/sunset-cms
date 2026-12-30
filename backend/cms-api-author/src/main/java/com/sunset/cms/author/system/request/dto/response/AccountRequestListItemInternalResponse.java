package com.sunset.cms.author.system.request.dto.response;

import java.time.OffsetDateTime;

/**
 * AccountRequestListItemInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AccountRequestListItemResponse로 변환해 내보낸다.
 */
public record AccountRequestListItemInternalResponse(
        Long id,
        String status,
        String statusDisplayLabel,
        String requestedUserid,
        String username,
        String email,
        String phone,
        String reason,
        OffsetDateTime createdAt,
        OffsetDateTime processedAt,
        String processedByUserid) {}
