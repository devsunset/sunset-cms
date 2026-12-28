package com.sunset.cms.author.stats.content.controller;

import com.sunset.cms.author.stats.content.dto.response.ContentHitDailyStatResponse;
import com.sunset.cms.author.stats.content.service.ContentHitStatsService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * ContentHitStatsController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Content hit stats", description = "발행 콘텐츠 공개 조회수(히트) 일별 통계")
@RestController
@RequestMapping("/api/content-hit-stats")
@Validated
@RequiredArgsConstructor
public class ContentHitStatsController {

    private final ContentHitStatsService contentHitStatsService;

    @Operation(summary = "콘텐츠 일별 조회수(히트)", description = "UTC 기준 당일은 raw 집계, 그 전일은 summary 테이블.")
    @PreAuthorize("@perm.has('RBAC_ADMIN','READ')")
    @GetMapping("/contents/{contentId}/daily")
    public ResponseEntity<ApiResponse<List<ContentHitDailyStatResponse>>> daily(
            @PathVariable @Positive long contentId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(contentHitStatsService.dailyTimeline(contentId, from, to)));
    }
}
