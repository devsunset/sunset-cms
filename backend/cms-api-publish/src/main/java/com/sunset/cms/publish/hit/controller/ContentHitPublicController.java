package com.sunset.cms.publish.hit.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.hit.dto.request.ContentHitRecordRequest;
import com.sunset.cms.publish.hit.service.ContentHitService;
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
