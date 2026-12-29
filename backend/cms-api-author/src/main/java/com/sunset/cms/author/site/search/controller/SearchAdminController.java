package com.sunset.cms.author.site.search.controller;

import com.sunset.cms.author.site.search.dto.request.SearchReindexRunRequest;
import com.sunset.cms.author.site.search.dto.response.SearchReindexRunResponse;
import com.sunset.cms.author.site.search.dto.response.SearchReindexHistoryResponse;
import com.sunset.cms.author.site.search.service.SearchAdminService;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * SearchAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Search Admin", description = "검색 인덱스 운영 API")
@RestController
@RequestMapping("/api/admin/site/search")
@RequiredArgsConstructor
public class SearchAdminController {

    private final SearchAdminService searchAdminService;

    @Operation(summary = "전체 재색인 실행", description = "PUBLISHED 콘텐츠를 대상으로 Elasticsearch 전체 재색인을 실행한다.")
    @PostMapping("/reindex-all")
    @PreAuthorize("@perm.has('SEARCH_INDEX','UPDATE')")
    public ResponseEntity<ApiResponse<SearchReindexRunResponse>> reindexAll(
            @RequestBody(required = false) SearchReindexRunRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean recreateIndex = request == null || !Boolean.FALSE.equals(request.recreateIndex());
        String actor = principal != null && principal.userId() != null ? principal.userId() : "unknown";
        return ResponseEntity.ok(ApiResponse.ok(searchAdminService.reindexAllPublished(recreateIndex, actor)));
    }

    @Operation(summary = "재색인 실행 이력 조회", description = "최근 재색인 실행 이력을 조회한다.")
    @GetMapping("/reindex-history")
    @PreAuthorize("@perm.has('SEARCH_INDEX','READ')")
    public ResponseEntity<ApiResponse<List<SearchReindexHistoryResponse>>> reindexHistory(
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(ApiResponse.ok(searchAdminService.listHistory(limit)));
    }
}
