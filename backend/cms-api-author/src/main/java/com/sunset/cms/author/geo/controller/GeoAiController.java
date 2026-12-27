package com.sunset.cms.author.geo.controller;

import com.sunset.cms.author.geo.dto.request.GeoRequests.AiGenerateRequest;
import com.sunset.cms.author.geo.dto.response.GeoResponses.AiGenerateResponse;
import com.sunset.cms.author.geo.dto.response.GeoResponses.AiGenerationResponse;
import com.sunset.cms.author.geo.dto.response.GeoResponses.AiStatusResponse;
import com.sunset.cms.author.geo.service.GeoAiService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * GEO AI 글쓰기 보조 API. 베이스 {@code /api/admin/geo}.
 * 권한: GEO_AI READ(상태·이력), CREATE(생성), UPDATE(승인·반려).
 * 승인 전 콘텐츠 반영 금지, 미설정 시 GEO-AI-001로 거부한다.
 */
@Tag(name = "GEO AI", description = "AI 글쓰기 보조 생성·승인·이력 API")
@RestController
@RequestMapping("/api/admin/geo")
@RequiredArgsConstructor
public class GeoAiController {

    private final GeoAiService geoAiService;

    @Operation(summary = "AI 제공자 상태", description = "설정 여부·모델·월 토큰 한도와 사용량")
    @GetMapping("/ai/status")
    @PreAuthorize("@perm.has('GEO_AI','READ')")
    public ResponseEntity<ApiResponse<AiStatusResponse>> status() {
        return ResponseEntity.ok(ApiResponse.ok(geoAiService.status()));
    }

    @Operation(summary = "AI 생성", description = "초안·요약·제목·FAQ 생성. 결과는 승인 대기 상태로 저장")
    @PostMapping("/ai/generate")
    @PreAuthorize("@perm.has('GEO_AI','CREATE')")
    public ResponseEntity<ApiResponse<AiGenerateResponse>> generate(
            @Valid @RequestBody AiGenerateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                geoAiService.generate(request, actor(principal))));
    }

    @Operation(summary = "AI 생성 승인·반영", description = "승인 시 콘텐츠 메타데이터에 반영(작업본 우선)")
    @PostMapping("/ai/generations/{id}/approve")
    @PreAuthorize("@perm.has('GEO_AI','UPDATE')")
    public ResponseEntity<ApiResponse<AiGenerationResponse>> approve(
            @PathVariable long id, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(geoAiService.approve(id, actor(principal))));
    }

    @Operation(summary = "AI 생성 반려")
    @PostMapping("/ai/generations/{id}/reject")
    @PreAuthorize("@perm.has('GEO_AI','UPDATE')")
    public ResponseEntity<ApiResponse<AiGenerationResponse>> reject(
            @PathVariable long id, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(geoAiService.reject(id, actor(principal))));
    }

    @Operation(summary = "AI 생성 이력")
    @GetMapping("/ai/generations")
    @PreAuthorize("@perm.has('GEO_AI','READ')")
    public ResponseEntity<ApiResponse<List<AiGenerationResponse>>> generations(
            @RequestParam(required = false) Long contentId,
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(geoAiService.listGenerations(contentId, limit)));
    }

    private static String actor(UserPrincipal principal) {
        return principal != null ? principal.userId() : null;
    }
}
