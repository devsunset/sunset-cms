package com.sunset.cms.author.system.template.controller;

import com.sunset.cms.author.system.template.dto.request.NotificationTemplateUpsertRequest;
import com.sunset.cms.author.system.template.dto.response.NotificationTemplateResponse;
import com.sunset.cms.author.system.template.service.NotificationTemplateAdminService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * NotificationTemplateAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Notification templates", description = "알림 템플릿 관리 API")
@RestController
@RequestMapping("/api/admin/system/templates")
@Validated
@RequiredArgsConstructor
public class NotificationTemplateAdminController {

    private final NotificationTemplateAdminService notificationTemplateAdminService;

    @Operation(summary = "알림 템플릿 목록")
    @GetMapping
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','READ')")
    public ResponseEntity<ApiResponse<List<NotificationTemplateResponse>>> list() {
        return ResponseEntity.ok(ApiResponse.ok(notificationTemplateAdminService.list()));
    }

    @Operation(summary = "알림 템플릿 단건")
    @GetMapping("/{templateCode}")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','READ')")
    public ResponseEntity<ApiResponse<NotificationTemplateResponse>> get(@PathVariable String templateCode) {
        return ResponseEntity.ok(ApiResponse.ok(notificationTemplateAdminService.get(templateCode)));
    }

    @Operation(summary = "알림 템플릿 생성/수정(upsert)")
    @PostMapping("/{templateCode}")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> upsert(
            @PathVariable String templateCode,
            @Valid @RequestBody NotificationTemplateUpsertRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(notificationTemplateAdminService.upsert(templateCode, body, authentication)));
    }

    @Operation(summary = "알림 템플릿 수정(기존 템플릿 편집)")
    @PatchMapping("/{templateCode}")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable String templateCode,
            @Valid @RequestBody NotificationTemplateUpsertRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(notificationTemplateAdminService.update(templateCode, body, authentication)));
    }

    @Operation(summary = "알림 템플릿 수정(PUT 호환)")
    @PutMapping("/{templateCode}")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> updatePut(
            @PathVariable String templateCode,
            @Valid @RequestBody NotificationTemplateUpsertRequest body,
            Authentication authentication) {
        return update(templateCode, body, authentication);
    }

    @Operation(summary = "알림 템플릿 삭제(미사용 정책)")
    @DeleteMapping("/{templateCode}")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(
            @PathVariable String templateCode, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(notificationTemplateAdminService.delete(templateCode, authentication)));
    }
}
