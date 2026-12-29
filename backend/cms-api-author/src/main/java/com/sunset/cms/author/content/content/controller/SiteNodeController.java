package com.sunset.cms.author.content.content.controller;

import com.sunset.cms.author.content.content.dto.response.SiteNodeResponse;
import com.sunset.cms.author.content.content.dto.response.SiteNodeDeleteCheckResponse;
import com.sunset.cms.author.content.content.dto.request.SiteNodeUpsertRequest;
import com.sunset.cms.author.content.content.service.SiteNodeService;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * SiteNodeController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "SiteNode", description = "콘텐츠 경로 트리(사이트 노드) 관리 API")
@RestController
@RequestMapping("/api/content/site-nodes")
@Validated
@RequiredArgsConstructor
public class SiteNodeController {

    private final SiteNodeService siteNodeService;

    @Operation(summary = "사이트 노드 트리 조회(평면 목록)")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/tree")
    public ResponseEntity<ApiResponse<List<SiteNodeResponse>>> tree() {
        // 트리는 서버에서 평면 목록으로 반환하고 프런트에서 계층 렌더링한다.
        return ResponseEntity.ok(ApiResponse.ok(siteNodeService.findTree()));
    }

    @Operation(summary = "사이트 노드 단건 조회")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SiteNodeResponse>> getById(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(siteNodeService.findById(id)));
    }

    @Operation(summary = "사이트 노드 생성")
    @PreAuthorize("@perm.has('CONTENT','CREATE')")
    @PostMapping
    public ResponseEntity<ApiResponse<SiteNodeResponse>> create(@Valid @RequestBody SiteNodeUpsertRequest request) {
        // 생성/수정 시 slug/path/binding 정책 검증은 service에서 일괄 수행한다.
        return ResponseEntity.ok(ApiResponse.ok(siteNodeService.create(request), "사이트 노드가 생성되었습니다."));
    }

    @Operation(summary = "사이트 노드 수정")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<SiteNodeResponse>> update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody SiteNodeUpsertRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(siteNodeService.update(id, request), "사이트 노드가 수정되었습니다."));
    }

    @Operation(summary = "사이트 노드 삭제")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable @Positive Long id) {
        siteNodeService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "사이트 노드 삭제 가능 여부 사전 점검")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @GetMapping("/{id}/delete-check")
    public ResponseEntity<ApiResponse<SiteNodeDeleteCheckResponse>> deleteCheck(@PathVariable @Positive Long id) {
        // 실제 삭제 전에 하위노드/연결콘텐츠 존재 여부를 사용자에게 안내하기 위한 선검증 API
        return ResponseEntity.ok(ApiResponse.ok(siteNodeService.checkDelete(id)));
    }
}
