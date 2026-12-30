package com.sunset.cms.publish.external.controller;

import com.sunset.cms.api.external.dto.response.ExternalContentResponse;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.publish.external.service.ExternalApiService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 외부 연동 API. X-API-Key 헤더 인증이 필수다. */
@Tag(name = "External", description = "외부 연동 API (API 키 인증)")
@RestController
@RequestMapping("/api/external/v1/contents")
@RequiredArgsConstructor
public class ExternalApiController {

    private final ExternalApiService externalApiService;

    @Operation(summary = "발행 콘텐츠 목록 조회(외부 연동)")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResultResponse<ExternalContentResponse>>> list(
            @RequestHeader(value = "X-API-Key", required = false) String apiKey,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                externalApiService.listContents(apiKey, request.getRemoteAddr(), page, size)));
    }

    @Operation(summary = "발행 콘텐츠 단건 조회(외부 연동)")
    @GetMapping("/{slug}")
    public ResponseEntity<ApiResponse<ExternalContentResponse>> get(
            @RequestHeader(value = "X-API-Key", required = false) String apiKey,
            @PathVariable String slug,
            HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                externalApiService.getContent(apiKey, request.getRemoteAddr(), slug)));
    }
}
