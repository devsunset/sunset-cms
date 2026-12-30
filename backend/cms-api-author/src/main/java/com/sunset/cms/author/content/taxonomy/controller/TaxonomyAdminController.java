package com.sunset.cms.author.content.taxonomy.controller;

import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupCreateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupUpdateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeCreateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeMoveRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeUpdateRequest;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyGroupResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyContentResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeCodeAvailabilityResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeDeleteCheckResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomySearchResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyTreeNodeResponse;
import com.sunset.cms.author.content.taxonomy.service.TaxonomyService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * TaxonomyAdminController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Taxonomy admin", description = "콘텐츠 텍사너미(분류) 관리 API")
@RestController
@RequestMapping("/api/admin/content/taxonomies")
@RequiredArgsConstructor
public class TaxonomyAdminController {

    private final TaxonomyService service;

    @Operation(summary = "텍사너미 그룹 목록")
    @GetMapping("/groups")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<List<TaxonomyGroupResponse>>> listGroups(
            @RequestParam(required = false) Boolean enabled
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listGroups(enabled)));
    }

    @Operation(summary = "텍사너미 그룹 생성")
    @PostMapping("/groups")
    @PreAuthorize("@perm.has('TAXONOMY','CREATE')")
    public ResponseEntity<ApiResponse<TaxonomyGroupResponse>> createGroup(@Valid @RequestBody TaxonomyGroupCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.createGroup(body)));
    }

    @Operation(summary = "텍사너미 그룹 수정")
    @PutMapping("/groups/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','UPDATE')")
    public ResponseEntity<ApiResponse<TaxonomyGroupResponse>> updateGroup(
            @PathVariable long id,
            @Valid @RequestBody TaxonomyGroupUpdateRequest body
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateGroup(id, body)));
    }

    @Operation(summary = "텍사너미 그룹 삭제(기본: 비활성)")
    @DeleteMapping("/groups/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteGroup(
            @PathVariable long id,
            @RequestParam(defaultValue = "false") boolean hard
    ) {
        service.deleteGroup(id, hard);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "그룹 루트 노드 조회(lazy)")
    @GetMapping("/{groupId}/root")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<List<TaxonomyTreeNodeResponse>>> root(
            @PathVariable long groupId,
            @RequestParam(required = false, defaultValue = "false") boolean includeDisabled
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listRoot(groupId, includeDisabled)));
    }

    @Operation(summary = "그룹 자식 노드 조회(lazy)")
    @GetMapping("/{groupId}/{parentId}/children")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<List<TaxonomyTreeNodeResponse>>> children(
            @PathVariable long groupId,
            @PathVariable long parentId,
            @RequestParam(required = false, defaultValue = "false") boolean includeDisabled
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listChildren(groupId, parentId, includeDisabled)));
    }

    @Operation(summary = "노드 코드 형식·그룹 내 중복 여부 확인")
    @GetMapping("/{groupId}/nodes/code-availability")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<TaxonomyNodeCodeAvailabilityResponse>> nodeCodeAvailability(
            @PathVariable long groupId,
            @RequestParam("code") String code,
            @RequestParam(value = "excludeId", required = false) Long excludeId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.assessNodeCodeAvailability(groupId, code, excludeId)));
    }

    @Operation(summary = "노드 생성")
    @PostMapping("/nodes")
    @PreAuthorize("@perm.has('TAXONOMY','CREATE')")
    public ResponseEntity<ApiResponse<TaxonomyNodeResponse>> createNode(@Valid @RequestBody TaxonomyNodeCreateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.createNode(body)));
    }

    @Operation(summary = "노드 수정")
    @PutMapping("/nodes/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','UPDATE')")
    public ResponseEntity<ApiResponse<TaxonomyNodeResponse>> updateNode(
            @PathVariable long id,
            @Valid @RequestBody TaxonomyNodeUpdateRequest body
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateNode(id, body)));
    }

    @Operation(summary = "노드 이동(드래그앤드랍)")
    @PatchMapping("/{groupId}/move")
    @PreAuthorize("@perm.has('TAXONOMY','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> move(
            @PathVariable long groupId,
            @Valid @RequestBody TaxonomyNodeMoveRequest body
    ) {
        service.moveNode(groupId, body);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "노드 삭제(기본: 비활성)")
    @DeleteMapping("/{groupId}/nodes/{id}")
    @PreAuthorize("@perm.has('TAXONOMY','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteNode(
            @PathVariable long groupId,
            @PathVariable long id,
            @RequestParam(defaultValue = "false") boolean hard
    ) {
        service.deleteNode(groupId, id, hard);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "노드 삭제 가능 여부 체크(hard delete 조건/사유)")
    @GetMapping("/{groupId}/nodes/{id}/delete-check")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<TaxonomyNodeDeleteCheckResponse>> deleteCheck(
            @PathVariable long groupId,
            @PathVariable long id
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.checkNodeDelete(groupId, id)));
    }

    @Operation(summary = "분류 기준 콘텐츠 목록(하위 포함 옵션)")
    @GetMapping("/{groupId}/{taxonomyId}/contents")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<TaxonomyContentResponse>>> contentsByTaxonomy(
            @PathVariable long groupId,
            @PathVariable long taxonomyId,
            @RequestParam(defaultValue = "true") boolean includeDescendants,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listContentsByTaxonomy(groupId, taxonomyId, includeDescendants, page, size)));
    }

    @Operation(summary = "노드 검색(경로 포함)")
    @GetMapping("/{groupId}/search")
    @PreAuthorize("@perm.has('TAXONOMY','READ')")
    public ResponseEntity<ApiResponse<List<TaxonomySearchResponse>>> search(
            @PathVariable long groupId,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "includeDisabled", defaultValue = "false") boolean includeDisabled
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.search(groupId, q, includeDisabled)));
    }
}

