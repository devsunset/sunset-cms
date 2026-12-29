package com.sunset.cms.author.log.export.controller;

import com.sunset.cms.author.log.export.dto.request.AccountRequestListExportRequest;
import com.sunset.cms.author.log.export.service.AccountRequestListExportService;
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

@Tag(name = "Admin account requests", description = "계정 신청 목록 내보내기")
@RestController
@RequestMapping("/api/admin/system/requests")
@Validated
@RequiredArgsConstructor
public class AccountRequestExportController {

    private final AccountRequestListExportService accountRequestListExportService;

    @Operation(summary = "계정 신청 목록 내보내기", description = "사유 필수. 건수 임계값에 따라 CSV 또는 XLSX.")
    @PostMapping("/export")
    @PreAuthorize("@perm.has('ACCOUNT_REQUEST','EXPORT_EXCEL')")
    public void export(
            @Valid @RequestBody AccountRequestListExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        accountRequestListExportService.export(body, request, response, authentication);
    }
}

