package com.sunset.cms.publish.search.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.search.dto.response.PublishSearchReindexResponse;
import com.sunset.cms.publish.search.dto.response.PublishSearchReindexHistoryResponse;
import com.sunset.cms.publish.search.service.PublishSearchReindexService;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * SearchAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Search Admin", description = "검색 인덱스 운영 관리 API")
@RestController
@RequestMapping("/api/admin/site/search")
@Validated
@RequiredArgsConstructor
public class SearchAdminController {

    private final PublishSearchReindexService publishSearchReindexService;

    @Operation(summary = "전체 재색인", description = "PUBLISHED 콘텐츠 전체를 Elasticsearch에 재색인한다. recreateIndex=true이면 인덱스를 재생성 후 적재한다.")
    @PostMapping("/reindex-all")
    @PreAuthorize("@perm.has('SEARCH_INDEX','UPDATE')")
    public ResponseEntity<ApiResponse<PublishSearchReindexResponse>> reindexAll(
            @RequestParam(defaultValue = "true") boolean recreateIndex,
            @AuthenticationPrincipal UserPrincipal principal) {
        String requestedBy = principal != null ? principal.userId() : null;
        return ResponseEntity.ok(ApiResponse.ok(publishSearchReindexService.reindexAllPublished(recreateIndex, requestedBy)));
    }

    @Operation(summary = "재색인 실행 이력", description = "최근 재색인 실행 이력을 조회한다.")
    @GetMapping("/reindex-history")
    @PreAuthorize("@perm.has('SEARCH_INDEX','READ')")
    public ResponseEntity<ApiResponse<List<PublishSearchReindexHistoryResponse>>> reindexHistory(
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(publishSearchReindexService.listHistory(limit)));
    }
}
