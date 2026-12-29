package com.sunset.cms.author.site.tag.controller;

import com.sunset.cms.author.site.tag.dto.request.TagMergeRequest;
import com.sunset.cms.author.site.tag.dto.request.TagUpsertRequest;
import com.sunset.cms.author.site.tag.dto.response.TagResponse;
import com.sunset.cms.author.site.tag.service.TagService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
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
 * TagController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/tags")
@Tag(name = "Tags", description = "태그 관리 API")
public class TagController {
    private final TagService tagService;

    @Operation(summary = "태그 목록 조회", description = "조건으로 태그 목록을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<List<TagResponse>>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String displayLabel,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) Boolean excluded,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.list(keyword, displayLabel, active, excluded, sortBy, sortDir)));
    }

    @Operation(summary = "태그 상세 조회", description = "태그 ID로 상세 정보를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<TagResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.get(id)));
    }

    @Operation(summary = "태그 생성", description = "새 태그를 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('TAXONOMY','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> create(
            @Valid @RequestBody TagUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.create(body, authentication)));
    }

    @Operation(summary = "태그 수정", description = "기존 태그를 수정한다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable @Positive long id, @Valid @RequestBody TagUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.update(id, body, authentication)));
    }

    @Operation(summary = "태그 삭제", description = "태그를 삭제한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.delete(id)));
    }

    @Operation(summary = "태그 병합", description = "원본 태그를 대상 태그로 병합한다.")
    @PostMapping("/merge")
    @PreAuthorize("@perm.has('TAXONOMY','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> merge(
            @Valid @RequestBody TagMergeRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(tagService.merge(body, authentication)));
    }
}
