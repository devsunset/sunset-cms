package com.sunset.cms.author.content.content.controller;

import com.sunset.cms.author.content.content.dto.request.ContentLockTokenRequest;
import com.sunset.cms.author.content.content.dto.response.ContentLockResponse;
import com.sunset.cms.author.content.content.service.ContentLockService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 콘텐츠 편집 잠금 API. 편집 화면 진입 시 획득하고 하트비트로 유지하며,
 * 다른 사용자가 보유 중이면 보유자 정보를 반환한다.
 */
@Tag(name = "Content Lock", description = "콘텐츠 편집 잠금 API")
@RestController
@RequestMapping("/api/content/contents/{id}/lock")
@Validated
@RequiredArgsConstructor
public class ContentLockController {

    private final ContentLockService contentLockService;

    @Operation(summary = "편집 잠금 상태 조회", description = "만료된 잠금은 없는 것으로 봅니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<ContentLockResponse>> status(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentLockService.status(id, principal.userId())));
    }

    @Operation(summary = "편집 잠금 획득",
            description = "다른 사용자가 보유 중이면 오류 대신 보유자 정보를 반환합니다. 본인 잠금이면 토큰을 교체합니다.")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PostMapping("/acquire")
    public ResponseEntity<ApiResponse<ContentLockResponse>> acquire(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentLockService.acquire(id, principal.userId())));
    }

    @Operation(summary = "편집 잠금 하트비트", description = "토큰이 맞을 때만 만료를 연장합니다.")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PostMapping("/heartbeat")
    public ResponseEntity<ApiResponse<ContentLockResponse>> heartbeat(
            @PathVariable @Positive Long id,
            @Valid @RequestBody(required = false) ContentLockTokenRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        String token = request != null ? request.lockToken() : null;
        return ResponseEntity.ok(ApiResponse.ok(
                contentLockService.heartbeat(id, principal.userId(), token)));
    }

    @Operation(summary = "편집 잠금 해제", description = "본인 토큰으로만 해제되며 이미 없으면 그대로 성공합니다.")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PostMapping("/release")
    public ResponseEntity<ApiResponse<ContentLockResponse>> release(
            @PathVariable @Positive Long id,
            @Valid @RequestBody(required = false) ContentLockTokenRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        String token = request != null ? request.lockToken() : null;
        return ResponseEntity.ok(ApiResponse.ok(
                contentLockService.release(id, principal.userId(), token)));
    }

    @Operation(summary = "편집 잠금 강제 해제",
            description = "CONTENT_LOCK:UPDATE 권한자(기본 최고 관리자·편집자)만 다른 사용자의 잠금을 해제할 수 있습니다.")
    @PreAuthorize("@perm.has('CONTENT_LOCK','UPDATE')")
    @PostMapping("/force-release")
    public ResponseEntity<ApiResponse<ContentLockResponse>> forceRelease(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentLockService.forceRelease(id, principal.userId()), "편집 잠금을 강제 해제했습니다."));
    }
}
