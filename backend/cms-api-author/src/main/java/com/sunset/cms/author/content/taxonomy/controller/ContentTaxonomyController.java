package com.sunset.cms.author.content.taxonomy.controller;

import com.sunset.cms.author.content.taxonomy.dto.request.ContentTaxonomyMapPutRequest;
import com.sunset.cms.author.content.taxonomy.dto.response.ContentTaxonomyMapResponse;
import com.sunset.cms.author.content.taxonomy.service.ContentTaxonomyService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * ContentTaxonomyController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Content taxonomy", description = "콘텐츠-텍사너미 매핑 API")
@RestController
@RequestMapping("/api/content/contents")
@Validated
@RequiredArgsConstructor
public class ContentTaxonomyController {

    private final ContentTaxonomyService service;

    @Operation(summary = "콘텐츠의 텍사너미 매핑 목록")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{contentId}/taxonomies")
    public ResponseEntity<ApiResponse<List<ContentTaxonomyMapResponse>>> list(@PathVariable @Positive long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(service.listMappings(contentId)));
    }

    @Operation(summary = "콘텐츠의 텍사너미 매핑 전체 교체")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PutMapping("/{contentId}/taxonomies")
    public ResponseEntity<ApiResponse<Void>> replace(
            @PathVariable @Positive long contentId,
            @Valid @RequestBody ContentTaxonomyMapPutRequest body
    ) {
        service.replaceMappings(contentId, body);
        return ResponseEntity.ok(ApiResponse.ok());
    }
}

