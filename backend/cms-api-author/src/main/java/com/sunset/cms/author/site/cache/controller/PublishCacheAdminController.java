package com.sunset.cms.author.site.cache.controller;

import com.sunset.cms.author.site.cache.dto.request.PublishCacheFlushRequest;
import com.sunset.cms.author.site.cache.dto.response.PublishCacheFlushResponse;
import com.sunset.cms.author.site.cache.dto.response.PublishCacheStatusResponse;
import com.sunset.cms.author.site.cache.dto.response.PublishCacheFlushHistoryResponse;
import com.sunset.cms.author.site.cache.service.PublishCacheAdminService;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * PublishCacheAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Publish Cache Admin", description = "Publish 공개 캐시 운영 API")
@RestController
@RequestMapping("/api/admin/site/cache/publish")
@RequiredArgsConstructor
public class PublishCacheAdminController {

    private final PublishCacheAdminService publishCacheAdminService;

    @Operation(summary = "Publish 캐시 상태 조회", description = "Redis 활성화 여부를 조회한다.")
    @GetMapping("/status")
    @PreAuthorize("@perm.has('SITE_CACHE','READ')")
    public ResponseEntity<ApiResponse<PublishCacheStatusResponse>> status() {
        return ResponseEntity.ok(ApiResponse.ok(publishCacheAdminService.getStatus()));
    }

    @Operation(summary = "Publish 캐시 무효화 이력", description = "최근 캐시 무효화 실행 이력을 조회한다.")
    @GetMapping("/history")
    @PreAuthorize("@perm.has('SITE_CACHE','READ')")
    public ResponseEntity<ApiResponse<List<PublishCacheFlushHistoryResponse>>> history(
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(ApiResponse.ok(publishCacheAdminService.listHistory(limit)));
    }

    @Operation(summary = "Publish 캐시 무효화", description = "scope별 공개 콘텐츠 캐시를 무효화한다.")
    @PostMapping("/flush")
    @PreAuthorize("@perm.has('SITE_CACHE','UPDATE')")
    public ResponseEntity<ApiResponse<PublishCacheFlushResponse>> flush(
            @Valid @RequestBody PublishCacheFlushRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(publishCacheAdminService.flush(request, principal)));
    }
}

