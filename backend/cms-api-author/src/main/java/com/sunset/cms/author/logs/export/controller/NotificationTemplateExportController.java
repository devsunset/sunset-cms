package com.sunset.cms.author.logs.export.controller;

import com.sunset.cms.author.logs.export.dto.request.NotificationTemplateExportRequest;
import com.sunset.cms.author.logs.export.service.NotificationTemplateExportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * NotificationTemplateExportController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Notification templates export", description = "알림 템플릿 목록 내보내기")
@RestController
@RequestMapping("/api/admin/system/templates")
@Validated
@RequiredArgsConstructor
public class NotificationTemplateExportController {

    private final NotificationTemplateExportService notificationTemplateExportService;

    @Operation(summary = "알림 템플릿 목록 내보내기", description = "사유 필수. 건수 임계값에 따라 XLSX 또는 CSV.")
    @PostMapping("/export")
    @PreAuthorize("@perm.has('INBOX_TEMPLATE','EXPORT_EXCEL')")
    public void export(
            @Valid @RequestBody NotificationTemplateExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        notificationTemplateExportService.export(body, request, response, authentication);
    }
}
