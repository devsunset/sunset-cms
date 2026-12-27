package com.sunset.cms.author.logs.audit.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.author.logs.audit.service.AuditLogService;
import com.sunset.cms.author.logs.audit.dto.params.AuditLogListParams;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.infra.audit.AuditLog;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;

/**
 * AuditLogController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Audit", description = "감사 로그 조회 (SUPER_ADMIN)")
@RestController
@RequestMapping("/api/logs/audit-logs")
@Validated
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
public class AuditLogController {
    private final AuditLogService auditLogService;

    @Operation(summary = "감사 로그 단건", description = "요청/응답 스냅샷 포함 (SUPER_ADMIN만)")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('AUDIT_LOG','READ')")
    public ResponseEntity<ApiResponse<AuditLog>> getById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(auditLogService.getById(id)));
    }

    @Operation(summary = "감사 로그 목록", description = "페이징·필터 조회 (SUPER_ADMIN만)")
    @GetMapping
    @PreAuthorize("@perm.has('AUDIT_LOG','READ')")
    public ResponseEntity<ApiResponse<SearchResult<AuditLog>>> list(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String accessType,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String cmsUsername,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(required = false) String actionType,
            @RequestParam(required = false) String resourceType,
            @RequestParam(required = false) Long resourceId,
            @RequestParam(required = false) String resourceSlug,
            @RequestParam(required = false) String requestUri,
            @RequestParam(required = false) String httpMethod,
            @RequestParam(required = false) String clientIp,
            @RequestParam(required = false) String userAgent,
            @RequestParam(required = false) Boolean success,
            @RequestParam(required = false) Integer responseStatus,
            @RequestParam(required = false) String traceId,
            @RequestParam(required = false) String errorCode,
            @RequestParam(required = false) String errorMessage,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(required = false) String scope,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        auditLogService.list(
                                new AuditLogListParams(
                                        id,
                                        userId,
                                        accessType,
                                        username,
                                        cmsUsername,
                                        role,
                                        actionType,
                                        resourceType,
                                        resourceId,
                                        resourceSlug,
                                        requestUri,
                                        httpMethod,
                                        clientIp,
                                        userAgent,
                                        success,
                                        responseStatus,
                                        traceId,
                                        errorCode,
                                        errorMessage,
                                        from,
                                        to,
                                        sortBy,
                                        sortDir,
                                        scope,
                                        page,
                                        size))));
    }
}
