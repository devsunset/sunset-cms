package com.sunset.cms.author.content.types.controller;

import com.sunset.cms.author.content.types.dto.request.ContentTypesCreateRequest;
import com.sunset.cms.author.content.types.dto.request.ContentTypesUpdateRequest;
import com.sunset.cms.author.content.types.dto.response.ContentTypesDetailResponse;
import com.sunset.cms.author.content.types.dto.response.ContentTypesSummaryResponse;
import com.sunset.cms.author.content.types.service.ContentTypesService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * ContentTypesController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 *
 * 템플릿 관리 메뉴와 같은 CONTENT_TEMPLATE 코드로 조회·생성·수정·삭제를 통일한다.
 * 권한 부여 메뉴(매트릭스)에서 역할별로 위임·회수할 수 있다.
 */

@Tag(name = "ContentTypes", description = "콘텐츠 유형(템플릿) 관리 API")
@RestController
@RequestMapping("/api/content/types")
@Validated
@RequiredArgsConstructor
public class ContentTypesController {

    private final ContentTypesService contentTypesService;

    @Operation(summary = "콘텐츠 유형 목록")
    @PreAuthorize("@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<List<ContentTypesSummaryResponse>>> list(
            @RequestParam(value = "activeOnly", defaultValue = "false") boolean activeOnly,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "status", required = false)
                    @Pattern(regexp = "^(DRAFT|ACTIVE|INACTIVE)$", message = "status는 DRAFT, ACTIVE, INACTIVE 중 하나여야 합니다.")
                    String status,
            @RequestParam(value = "sort", required = false)
                    @Pattern(regexp = "^(updatedAt-desc|name-asc)$", message = "sort는 updatedAt-desc, name-asc 중 하나여야 합니다.")
                    String sort) {
        return ResponseEntity.ok(ApiResponse.ok(contentTypesService.listSummaries(activeOnly, q, status, sort)));
    }

    @Operation(summary = "콘텐츠 유형 상세(블록 포함)")
    @PreAuthorize("@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentTypesDetailResponse>> findById(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentTypesService.findById(id)));
    }

    @Operation(summary = "콘텐츠 유형 생성")
    @PreAuthorize("@perm.has('CONTENT_TEMPLATE','CREATE')")
    @PostMapping
    public ResponseEntity<ApiResponse<ContentTypesDetailResponse>> create(
            @Valid @RequestBody ContentTypesCreateRequest request, Authentication authentication) {
        ContentTypesDetailResponse created = contentTypesService.create(request, authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, "콘텐츠 유형이 생성되었습니다."));
    }

    @Operation(summary = "콘텐츠 유형 수정")
    @PreAuthorize("@perm.has('CONTENT_TEMPLATE','UPDATE')")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentTypesDetailResponse>> update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody ContentTypesUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(contentTypesService.update(id, request, authentication), "저장되었습니다."));
    }

    @Operation(
            summary = "콘텐츠 유형 삭제(초안만)",
            description = "DRAFT 상태인 유형만 행을 삭제(영구)합니다. ACTIVE·INACTIVE 는 편집 API로 상태를 변경하세요. "
                    + "콘텐츠가 참조 중이면 content_type_id 는 ON DELETE SET NULL 로 NULL 됩니다.")
    @PreAuthorize("@perm.has('CONTENT_TEMPLATE','DELETE')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteDraft(
            @PathVariable @Positive Long id, Authentication authentication) {
        contentTypesService.deleteDraftOnly(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok());
    }
}
