package com.sunset.cms.author.log.export.dto.request;

import com.sunset.cms.author.log.export.model.ExportDownloadMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/**
 * AuditExportRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AuditExportRequest(
    @NotBlank
    @Size(max = 2000)
        String reason,
    @NotNull
        ExportDownloadMode mode,
        Integer page,
        Integer pageSize,
        Long id,
        String userId,
        String username,
        String cmsUsername,
        String role,
        String actionType,
        String resourceType,
        Long resourceId,
        String accessType,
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
        String scope,
        String sortBy,
        String sortDir) {
}
