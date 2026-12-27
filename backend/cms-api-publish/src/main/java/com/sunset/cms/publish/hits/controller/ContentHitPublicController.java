package com.sunset.cms.publish.hits.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.hits.dto.request.ContentHitRecordRequest;
import com.sunset.cms.publish.hits.service.ContentHitService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * ContentHitPublicController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Publish", description = "발행된 콘텐츠 조회 API (View 전용)")
@RestController
@RequestMapping("/api/content/contents/hits")
@Validated
@RequiredArgsConstructor
public class ContentHitPublicController {

    private final ContentHitService contentHitService;

    @Operation(summary = "콘텐츠 조회수(히트) 기록", description = "PUBLISHED 콘텐츠 id만 허용. 정적 페이지 등에서 비콘으로 호출.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @PostMapping
    public ResponseEntity<ApiResponse<Void>> recordHit(@Valid @RequestBody ContentHitRecordRequest body) {
        contentHitService.recordClientHit(body);
        return ResponseEntity.ok(ApiResponse.ok());
    }
}
