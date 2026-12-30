package com.sunset.cms.author.log.audit.dto.request;

import java.time.OffsetDateTime;

/**
 * AuditLogListInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AuditLogListInternalRequest(
        Long id,
        String userId,
        String accessType,
        String username,
        String cmsUsername,
        String role,
        String actionType,
        String resourceType,
        Long resourceId,
        String resourceSlug,
        String requestUri,
        String httpMethod,
        String clientIp,
        String userAgent,
        Boolean success,
        Integer responseStatus,
        String traceId,
        String errorCode,
        String errorMessage,
        OffsetDateTime from,
        OffsetDateTime to,
        String sortBy,
        String sortDir,
        String scope,
        int page,
        int size) {}
