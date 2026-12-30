package com.sunset.cms.author.site.geo.controller;

import com.sunset.cms.author.site.geo.dto.response.JsonLdResponse;
import com.sunset.cms.author.site.geo.dto.response.PublishReadinessResponse;
import com.sunset.cms.author.site.geo.dto.response.ScoreResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoScoreSummaryResponse;
import com.sunset.cms.author.site.geo.service.GeoContentService;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * GEO 콘텐츠 점수·JSON-LD·배포 준비 상태 API. 베이스 {@code /api/admin/geo}.
 * 권한: GEO_SCORE READ(조회), UPDATE(평가 이력 저장).
 */
@Tag(name = "GEO Content", description = "GEO 점수·JSON-LD·배포 준비 상태 API")
@RestController
@RequestMapping("/api/admin/geo")
@RequiredArgsConstructor
public class GeoContentController {

    private final GeoContentService geoContentService;
    private final GeoPublishReadinessService readinessService;

    @Operation(summary = "JSON-LD 미리보기", description = "콘텐츠 타입/메타데이터 기반 JSON-LD와 필수 필드 경고")
    @GetMapping("/contents/{id}/jsonld")
    @PreAuthorize("@perm.has('GEO_SCORE','READ')")
    public ResponseEntity<ApiResponse<JsonLdResponse>> jsonLd(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(geoContentService.jsonLd(id)));
    }

    @Operation(summary = "GEO 점수 조회", description = "저장 없이 즉시 계산한 항목별 점수·근거·개선 가이드")
    @GetMapping("/contents/{id}/score")
    @PreAuthorize("@perm.has('GEO_SCORE','READ')")
    public ResponseEntity<ApiResponse<ScoreResponse>> score(@PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(geoContentService.score(id)));
    }

    @Operation(summary = "GEO 점수 평가·이력 저장", description = "점수를 계산하고 이력 테이블에 적재")
    @PostMapping("/contents/{id}/score/evaluate")
    @PreAuthorize("@perm.has('GEO_SCORE','UPDATE')")
    public ResponseEntity<ApiResponse<ScoreResponse>> evaluate(
            @PathVariable long id, @AuthenticationPrincipal UserPrincipal principal) {
        String actor = principal != null ? principal.userId() : null;
        return ResponseEntity.ok(ApiResponse.ok(geoContentService.evaluateAndSave(id, actor)));
    }

    @Operation(summary = "GEO 점수 이력", description = "콘텐츠별 평가 이력 최신순")
    @GetMapping("/contents/{id}/score/history")
    @PreAuthorize("@perm.has('GEO_SCORE','READ')")
    public ResponseEntity<ApiResponse<List<ScoreResponse>>> scoreHistory(
            @PathVariable long id,
            @RequestParam(defaultValue = "20") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(geoContentService.scoreHistory(id, limit)));
    }

    @Operation(summary = "GEO 점수 목록", description = "콘텐츠별 최신 평가 점수 목록")
    @GetMapping("/scores")
    @PreAuthorize("@perm.has('GEO_SCORE','READ')")
    public ResponseEntity<ApiResponse<List<GeoScoreSummaryResponse>>> scores(
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(geoContentService.latestScores(limit)));
    }

    @Operation(summary = "배포 준비 상태", description = "SEO/GEO 메타데이터 경고 목록. 배포를 차단하지 않는다")
    @GetMapping("/contents/{id}/publish-readiness")
    @PreAuthorize("@perm.has('GEO_SCORE','READ')")
    public ResponseEntity<ApiResponse<PublishReadinessResponse>> publishReadiness(
            @PathVariable long id) {
        return ResponseEntity.ok(ApiResponse.ok(readinessService.readiness(id)));
    }
}
