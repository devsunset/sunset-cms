package com.sunset.cms.author.content.type.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/**
 * ContentTypesSummaryInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 ContentTypesSummaryResponse로 변환해 내보낸다.
 */
public record ContentTypesSummaryInternalResponse(
        Long id,
        String code,
        String name,
        String description,
        String status,
        LocalDateTime updatedAt,
        Long linkedContentCount,
        List<String> blockTypes,
        Long blockCount) {}
