package com.sunset.cms.author.system.apitoken.controller;

import com.sunset.cms.author.system.apitoken.dto.request.ApiTokenRequestCreateRequest;
import com.sunset.cms.author.system.apitoken.dto.response.ApiTokenRequestSubmitResponse;
import com.sunset.cms.author.system.apitoken.service.ApiTokenAdminService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 비로그인 API 사용 신청. 관리자 승인 전까지 토큰은 발급되지 않는다. */
@Tag(name = "Public API token request", description = "비로그인 API 사용 신청")
@RestController
@RequestMapping("/api/public/api-token-requests")
@Validated
@RequiredArgsConstructor
public class PublicApiTokenRequestController {

    private final ApiTokenAdminService apiTokenAdminService;

    @Operation(summary = "API 사용 신청", description = "인증 없이 접수. IP별 신청 횟수를 제한한다.")
    @PostMapping
    public ResponseEntity<ApiResponse<ApiTokenRequestSubmitResponse>> submit(
            @Valid @RequestBody ApiTokenRequestCreateRequest body,
            HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                apiTokenAdminService.submitRequest(body, request.getRemoteAddr())));
    }
}
