package com.sunset.cms.author.system.license.controller;

import com.sunset.cms.author.system.license.dto.response.LicenseStatusResponse;
import com.sunset.cms.author.system.license.service.LicenseService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 라이선스 상태 조회 API. */
@Tag(name = "License", description = "라이선스 상태와 사용량 실측")
@RestController
@RequestMapping("/api/admin/system/license")
@RequiredArgsConstructor
public class LicenseController {

    private final LicenseService licenseService;

    @Operation(summary = "라이선스 상태 조회")
    @PreAuthorize("@perm.has('USER_ADMIN','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<LicenseStatusResponse>> get() {
        return ResponseEntity.ok(ApiResponse.ok(licenseService.status()));
    }
}
