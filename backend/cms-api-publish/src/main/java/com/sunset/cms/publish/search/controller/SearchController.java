package com.sunset.cms.publish.search.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.publish.search.service.SearchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotBlank;
import com.sunset.cms.publish.search.dto.response.SearchHitResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * SearchController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Search", description = "검색 API")
@RestController
@RequestMapping("/api/search")
@Validated
public class SearchController {

    private final SearchService searchService;

    public SearchController(SearchService searchService) {
        this.searchService = searchService;
    }

    @Operation(summary = "콘텐츠 검색", description = "Elasticsearch 기반 전문 검색. total, page, size 메타 포함. allow-public-content-read=true 시 인증 없이 호출 가능.")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResult<SearchHitResponse>>> search(
            @RequestParam @NotBlank(message = "검색어(q)는 필수이며 공백만 있을 수 없습니다.") String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(searchService.search(q.trim(), page, size)));
    }
}
