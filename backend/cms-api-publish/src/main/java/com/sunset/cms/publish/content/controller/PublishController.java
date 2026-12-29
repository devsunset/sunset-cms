package com.sunset.cms.publish.content.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.publish.content.service.PublishService;
import com.sunset.cms.publish.content.dto.response.ModuleMenuItemResponse;
import com.sunset.cms.publish.content.dto.response.ResolvedPathResponse;
import com.sunset.cms.publish.content.dto.response.SiteTreeNodeResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * PublishController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Publish", description = "발행된 콘텐츠 조회 API (View 전용)")
@RestController
@RequestMapping("/api/content/contents")
@Validated
@RequiredArgsConstructor
public class PublishController {

    private final PublishService publishService;

    @Operation(summary = "발행된 콘텐츠 단건 조회(슬러그)", description = "PUBLISHED 상태인 콘텐츠만 조회(단일 slug segment). 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/by-slug/{slug}")
    public ResponseEntity<ApiResponse<ContentResponse>> getByPublishedSlug(
            @PathVariable @NotBlank @Size(max = ContentSlug.MAX_LENGTH) String slug) {
        return ResponseEntity.ok(ApiResponse.ok(publishService.findPublishedBySlug(slug)));
    }

    @Operation(summary = "발행된 콘텐츠 목록 조회", description = "PUBLISHED 상태만 페이지 단위 조회. total, page, size, items 메타 포함. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResult<ContentResponse>>> getAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String locale) {
        return ResponseEntity.ok(ApiResponse.ok(publishService.findAllPublished(page, size, locale)));
    }

    @Operation(summary = "경로 기준 하위 콘텐츠 조회", description = "지정 경로(path) 기준으로 하위 노드의 발행 콘텐츠를 조회한다.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/by-path-prefix")
    public ResponseEntity<ApiResponse<SearchResult<ContentResponse>>> getByPathPrefix(
            @RequestParam(defaultValue = "/") String path,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(publishService.findPublishedByPathPrefix(path, page, size)));
    }

    @Operation(summary = "상단 모듈 메뉴 조회", description = "루트(Home) 하위 1레벨 ACTIVE LEAF_MODULE 노드 목록을 반환한다.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/modules/top-level")
    public ResponseEntity<ApiResponse<List<ModuleMenuItemResponse>>> getTopLevelModuleMenus() {
        return ResponseEntity.ok(ApiResponse.ok(publishService.findTopLevelModuleMenus()));
    }

    @Operation(summary = "공개 메뉴 트리 조회", description = "ACTIVE 사이트 노드 전체를 평면 목록으로 반환한다. 메가메뉴·LNB·사이트맵 구성용이며 인증 없이 호출 가능하다.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/modules/tree")
    public ResponseEntity<ApiResponse<List<SiteTreeNodeResponse>>> getSiteTree() {
        return ResponseEntity.ok(ApiResponse.ok(publishService.findSiteTree()));
    }

    @Operation(summary = "경로 해석", description = "사이트 노드 경로를 해석해 CMS 콘텐츠 또는 APP_SCREEN 바인딩을 반환한다.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/resolve")
    public ResponseEntity<ApiResponse<ResolvedPathResponse>> resolvePath(
            @RequestParam(defaultValue = "/") String path) {
        return ResponseEntity.ok(ApiResponse.ok(publishService.resolveByPath(path)));
    }
}
