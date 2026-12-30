package com.sunset.cms.author.log.export.controller;

import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogExportRequest;
import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogListInternalRequest;
import com.sunset.cms.author.log.export.service.ExportDownloadLogExportService;
import com.sunset.cms.author.log.export.service.ExportDownloadLogQueryService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.OffsetDateTime;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * ExportDownloadLogController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Export download log", description = "목록 다운로드 이력·사유 조회")
@RestController
@RequestMapping("/api/admin/logs/export-download-logs")
@Validated
public class ExportDownloadLogController {
    private final ExportDownloadLogQueryService exportDownloadLogQueryService;
    private final ExportDownloadLogExportService exportDownloadLogExportService;

    public ExportDownloadLogController(
            ExportDownloadLogQueryService exportDownloadLogQueryService,
            ExportDownloadLogExportService exportDownloadLogExportService) {
        this.exportDownloadLogQueryService = exportDownloadLogQueryService;
        this.exportDownloadLogExportService = exportDownloadLogExportService;
    }

    @Operation(summary = "다운로드 이력 목록", description = "페이징·필터 조회")
    @GetMapping
    @PreAuthorize("@perm.has('DOWNLOAD_EXPORT_LOG','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<ExportDownloadLogItemResponse>>> list(
            @RequestParam(required = false) Long id,
            @RequestParam(required = false) String exportType,
            @RequestParam(required = false) Boolean success,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String downloadMode,
            @RequestParam(required = false) String fileFormat,
            @RequestParam(required = false) Long rowCountEq,
            @RequestParam(required = false) Integer thresholdMin,
            @RequestParam(required = false) Integer thresholdMax,
            @RequestParam(required = false) String reasonContains,
            @RequestParam(required = false) String usernameContains,
            @RequestParam(required = false) String roleNameContains,
            @RequestParam(required = false) String filterSnapshotContains,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        exportDownloadLogQueryService.list(
                                new ExportDownloadLogListInternalRequest(
                                        id,
                                        exportType,
                                        success,
                                        userId,
                                        downloadMode,
                                        fileFormat,
                                        rowCountEq,
                                        thresholdMin,
                                        thresholdMax,
                                        reasonContains,
                                        usernameContains,
                                        roleNameContains,
                                        filterSnapshotContains,
                                        from,
                                        to,
                                        sortBy,
                                        sortDir,
                                        page,
                                        size))));
    }

    @Operation(summary = "다운로드 이력 엑셀/CSV 내보내기", description = "사유 필수. 건수 임계값에 따라 XLSX 또는 CSV.")
    @PostMapping("/export")
    @PreAuthorize("@perm.has('DOWNLOAD_EXPORT_LOG','EXPORT_EXCEL')")
    public void export(
            @Valid @RequestBody ExportDownloadLogExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        exportDownloadLogExportService.export(body, request, response, authentication);
    }

}
