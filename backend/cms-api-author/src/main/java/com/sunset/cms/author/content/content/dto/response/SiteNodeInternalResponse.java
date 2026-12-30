package com.sunset.cms.author.content.content.dto.response;

import java.time.LocalDateTime;
import java.util.Map;
/**
 * SiteNodeInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record SiteNodeInternalResponse(
        Long id,
        Long parentId,
        String name,
        String slugSegment,
        String path,
        String nodeRole,
        String bindingType,
        String bindingRef,
        Map<String, Object> bindingParams,
        Map<String, Object> nameI18n,
        String status,
        Integer sortOrder,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
