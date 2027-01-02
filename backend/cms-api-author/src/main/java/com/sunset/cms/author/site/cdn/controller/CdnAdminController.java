package com.sunset.cms.author.site.cdn.controller;

import com.sunset.cms.author.site.cdn.dto.request.CdnPurgeRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnTargetUpsertRequest;
import com.sunset.cms.author.site.cdn.dto.response.CdnPurgeLogResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnTargetResponse;
import com.sunset.cms.author.site.cdn.service.CdnPurgeService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * CDN 캐시 무효화 API. 메뉴(CDN 캐시 무효화)와 같은 SITE_CDN 권한 코드를 쓰며
 * 조회는 READ, 대상 변경·수동 발송은 CREATE/UPDATE/DELETE가 필요하다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/cdn")
@Tag(name = "Cdn", description = "CDN purge 웹훅 API")
@Validated
public class CdnAdminController {

    private final CdnPurgeService cdnPurgeService;

    @Operation(summary = "CDN 대상 목록 조회")
    @GetMapping("/targets")
    @PreAuthorize("@perm.has('SITE_CDN','READ')")
    public ResponseEntity<ApiResponse<List<CdnTargetResponse>>> listTargets() {
        return ResponseEntity.ok(ApiResponse.ok(cdnPurgeService.listTargets()));
    }

    @Operation(summary = "CDN 대상 등록")
    @PostMapping("/targets")
    @PreAuthorize("@perm.has('SITE_CDN','CREATE')")
    public ResponseEntity<ApiResponse<CdnTargetResponse>> createTarget(
            @Valid @RequestBody CdnTargetUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(cdnPurgeService.createTarget(body, authentication), "CDN 대상이 등록됐습니다."));
    }

    @Operation(summary = "CDN 대상 수정")
    @PutMapping("/targets/{id}")
    @PreAuthorize("@perm.has('SITE_CDN','UPDATE')")
    public ResponseEntity<ApiResponse<CdnTargetResponse>> updateTarget(
            @PathVariable @Positive long id,
            @Valid @RequestBody CdnTargetUpsertRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(cdnPurgeService.updateTarget(id, body, authentication), "CDN 대상이 수정됐습니다."));
    }

    @Operation(summary = "CDN 대상 삭제")
    @DeleteMapping("/targets/{id}")
    @PreAuthorize("@perm.has('SITE_CDN','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteTarget(@PathVariable @Positive long id) {
        cdnPurgeService.deleteTarget(id);
        return ResponseEntity.ok(ApiResponse.ok(null, "CDN 대상이 삭제됐습니다."));
    }

    @Operation(summary = "CDN 대상 테스트 발송")
    @PostMapping("/targets/{id}/test")
    @PreAuthorize("@perm.has('SITE_CDN','UPDATE')")
    public ResponseEntity<ApiResponse<CdnPurgeLogResponse>> sendTest(
            @PathVariable @Positive long id, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cdnPurgeService.sendTest(id, authentication)));
    }

    @Operation(summary = "수동 purge 발송", description = "활성화된 모든 대상에 무효화 웹훅을 보낸다.")
    @PostMapping("/purge")
    @PreAuthorize("@perm.has('SITE_CDN','UPDATE')")
    public ResponseEntity<ApiResponse<List<CdnPurgeLogResponse>>> purgeManually(
            @Valid @RequestBody(required = false) CdnPurgeRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cdnPurgeService.purgeManually(body, authentication)));
    }

    @Operation(summary = "purge 발송 이력 조회")
    @GetMapping("/logs")
    @PreAuthorize("@perm.has('SITE_CDN','READ')")
    public ResponseEntity<ApiResponse<List<CdnPurgeLogResponse>>> listLogs(
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(cdnPurgeService.listLogs(limit)));
    }

    @Operation(summary = "실패한 purge 재발송")
    @PostMapping("/logs/{id}/resend")
    @PreAuthorize("@perm.has('SITE_CDN','UPDATE')")
    public ResponseEntity<ApiResponse<CdnPurgeLogResponse>> resend(
            @PathVariable @Positive long id, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cdnPurgeService.resend(id, authentication)));
    }
}
