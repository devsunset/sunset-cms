package com.sunset.cms.author.content.content.controller;

import com.sunset.cms.author.content.content.dto.request.ContentScheduleRequest;
import com.sunset.cms.author.content.content.dto.response.ContentDiffResponse;
import com.sunset.cms.author.content.content.dto.response.ContentRevisionDiffResponse;
import com.sunset.cms.author.content.content.service.ContentRevisionService;
import com.sunset.cms.author.content.content.service.ContentTrashService;
import com.sunset.cms.common.dto.response.ContentRevisionResponse;

import com.sunset.cms.author.content.content.dto.request.ContentCreateRequest;
import com.sunset.cms.author.content.content.dto.request.ContentListRequest;
import com.sunset.cms.author.content.content.dto.request.ContentUpdateRequest;
import com.sunset.cms.author.content.content.service.ContentService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.format.annotation.DateTimeFormat;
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
 * ContentController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Content", description = "콘텐츠 작성/관리 API")
@RestController
@RequestMapping("/api/content/contents")
@Validated
@RequiredArgsConstructor
public class ContentController {

    private final ContentService contentService;
    private final ContentRevisionService contentRevisionService;
    private final ContentTrashService contentTrashService;

    @Operation(summary = "슬러그 사용 가능 여부", description = "작성 화면 중복 검사용. 동일 부모 사이트 노드(siteNodeId) 범위에서만 검사. excludeId는 수정 시 본인 행 제외.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/slug-availability")
    public ResponseEntity<ApiResponse<Boolean>> slugAvailability(
            @RequestParam("slug") String slug,
            @RequestParam(value = "excludeId", required = false) Long excludeId,
            @RequestParam(value = "siteNodeId", required = false) Long siteNodeId) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.isSlugAvailable(slug, excludeId, siteNodeId)));
    }

    @Operation(summary = "콘텐츠 생성")
    @PreAuthorize("@perm.has('CONTENT','CREATE')")
    @PostMapping
    public ResponseEntity<ApiResponse<ContentResponse>> create(
            @Valid @RequestBody ContentCreateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        ContentResponse content = contentService.create(request, principal.userId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(content, "콘텐츠가 생성되었습니다."));
    }

    @Operation(summary = "콘텐츠 조회")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentResponse>> getById(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findById(id)));
    }

    @Operation(summary = "라이브 콘텐츠 조회(ID)", description = "cms_content 마스터만 id로 조회합니다. 서비스 상태와 무관합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/live")
    public ResponseEntity<ApiResponse<ContentResponse>> getLiveById(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findLiveById(id)));
    }

    @Operation(summary = "작업본(활성 리비전) 조회(ID)", description = "cms_content_revision(active_revision_id)만 마스터 id로 조회합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/revision")
    public ResponseEntity<ApiResponse<ContentResponse>> getActiveRevisionByContentId(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findActiveRevisionByContentId(id)));
    }

    @Operation(summary = "콘텐츠 조회(슬러그)", description = "단일 slug segment로 콘텐츠를 조회합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/by-slug/{slug}")
    public ResponseEntity<ApiResponse<ContentResponse>> getBySlug(
            @PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findBySlug(slug)));
    }

    @Operation(summary = "라이브 콘텐츠 조회(슬러그)", description = "cms_content(라이브)만 조회합니다. 활성 리비전이 있어도 무시합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/by-slug/{slug}/live")
    public ResponseEntity<ApiResponse<ContentResponse>> getLiveBySlug(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findLiveBySlug(slug)));
    }

    @Operation(summary = "작업본(활성 리비전) 조회(슬러그)", description = "cms_content_revision(active_revision_id)만 조회합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/by-slug/{slug}/revision")
    public ResponseEntity<ApiResponse<ContentResponse>> getActiveRevisionBySlug(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findActiveRevisionBySlug(slug)));
    }

    @Operation(summary = "콘텐츠 목록 조회", description = "total, page, size, items 메타 포함. 페이지네이션 UX용.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResult<ContentResponse>>> getAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(value = "id", required = false) Long id,
            @RequestParam(value = "siteNodeId", required = false) Long siteNodeId,
            @RequestParam(value = "includeDescendants", defaultValue = "true") boolean includeDescendants,
            @RequestParam(value = "taxonomyId", required = false) Long taxonomyId,
            @RequestParam(value = "mappingFilter", required = false) String mappingFilter,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "slug", required = false) String slug,
            @RequestParam(value = "author", required = false) String author,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "serviceStatus", required = false) String serviceStatus,
            @RequestParam(value = "serviceStatusAtFrom", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime serviceStatusAtFrom,
            @RequestParam(value = "serviceStatusAtTo", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime serviceStatusAtTo,
            @RequestParam(value = "workflowStatus", required = false) String workflowStatus,
            @RequestParam(value = "workflowStatusAtFrom", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime workflowStatusAtFrom,
            @RequestParam(value = "workflowStatusAtTo", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime workflowStatusAtTo,
            @RequestParam(value = "serviceStatusActor", required = false) String serviceStatusActor,
            @RequestParam(value = "workflowStatusActor", required = false) String workflowStatusActor,
            @RequestParam(value = "sortBy", required = false) String sortBy,
            @RequestParam(value = "sortDir", required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findAll(new ContentListRequest(
                page,
                size,
                id,
                siteNodeId,
                includeDescendants,
                taxonomyId,
                mappingFilter,
                q,
                title,
                slug,
                author,
                status,
                serviceStatus,
                serviceStatusAtFrom,
                serviceStatusAtTo,
                workflowStatus,
                workflowStatusAtFrom,
                workflowStatusAtTo,
                serviceStatusActor,
                workflowStatusActor,
                sortBy,
                sortDir))));
    }

    @Operation(summary = "승인 대기 큐 조회",
            description = "workflow_status=PENDING_APPROVAL 상태만 조회합니다. q는 제목·슬러그·작성자·ID 검색, "
                    + "sortBy는 title/updatedAt/createdAt/id/author 화이트리스트, 기본은 상신 최신순입니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/workflow/pending")
    public ResponseEntity<ApiResponse<SearchResult<ContentResponse>>> getPendingApprovals(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "sortBy", required = false) String sortBy,
            @RequestParam(value = "sortDir", required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.findPendingApprovals(page, size, q, sortBy, sortDir)));
    }

    @Operation(summary = "콘텐츠 수정", description = "null 또는 생략된 필드는 기존 값 유지(부분 수정).")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentResponse>> update(
            @PathVariable @Positive Long id,
            @Valid @RequestBody ContentUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.update(id, request, principal.userId()), "콘텐츠가 수정되었습니다."));
    }

    @Operation(summary = "콘텐츠 삭제(휴지통 이동)", description = "즉시 공개·목록에서 제외되고 휴지통에서 복원할 수 있습니다. 영구 삭제는 휴지통에서만 가능합니다.")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        contentTrashService.deleteToTrash(id, principal.userId());
        return ResponseEntity.ok(ApiResponse.ok(null, "휴지통으로 이동했습니다."));
    }

    @Operation(summary = "휴지통 목록", description = "삭제 최신순. q는 제목·슬러그 검색.")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @GetMapping("/trash")
    public ResponseEntity<ApiResponse<SearchResult<ContentResponse>>> listTrash(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(value = "q", required = false) String q) {
        return ResponseEntity.ok(ApiResponse.ok(contentTrashService.listTrash(page, size, q)));
    }

    @Operation(summary = "휴지통 복원", description = "슬러그가 다른 콘텐츠에 점유됐으면 409로 거부합니다.")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @PostMapping("/{id}/trash/restore")
    public ResponseEntity<ApiResponse<ContentResponse>> restoreFromTrash(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentTrashService.restoreFromTrash(id, principal.userId()), "휴지통에서 복원했습니다."));
    }

    @Operation(summary = "영구 삭제", description = "휴지통 콘텐츠만 영구 삭제합니다. 되돌릴 수 없습니다.")
    @PreAuthorize("@perm.has('CONTENT','DELETE')")
    @DeleteMapping("/{id}/trash/purge")
    public ResponseEntity<ApiResponse<Void>> purge(
            @PathVariable @Positive Long id) {
        contentTrashService.purge(id);
        return ResponseEntity.ok(ApiResponse.ok(null, "영구 삭제했습니다."));
    }

    @Operation(summary = "콘텐츠 발행", description = "DRAFT 상태의 콘텐츠를 PUBLISHED로 변경. 발행된 콘텐츠만 Publish API에서 조회 가능.")
    @PreAuthorize("@perm.has('CONTENT','PUBLISH')")
    @PostMapping("/{id}/publish")
    public ResponseEntity<ApiResponse<ContentResponse>> publish(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.publish(id, principal.userId()), "콘텐츠가 발행되었습니다."));
    }

    @Operation(summary = "예약 발행", description = "지정한 미래 시각에 작업본을 자동 발행합니다. 만료 시각은 예약 시각보다 이후여야 합니다.")
    @PreAuthorize("@perm.has('CONTENT','PUBLISH')")
    @PostMapping("/{id}/workflow/schedule")
    public ResponseEntity<ApiResponse<ContentResponse>> schedule(
            @PathVariable @Positive Long id,
            @Valid @RequestBody ContentScheduleRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentService.schedule(id, request.scheduledPublishAt(), principal.userId()), "예약 발행이 등록되었습니다."));
    }

    @Operation(summary = "예약 발행 취소", description = "작업본을 편집 가능 상태로 되돌립니다.")
    @PreAuthorize("@perm.has('CONTENT','PUBLISH')")
    @PostMapping("/{id}/workflow/schedule/cancel")
    public ResponseEntity<ApiResponse<ContentResponse>> cancelSchedule(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentService.cancelSchedule(id, principal.userId()), "예약 발행이 취소되었습니다."));
    }

    @Operation(summary = "콘텐츠 아카이브", description = "콘텐츠를 ARCHIVED 상태로 변경.")
    @PreAuthorize("@perm.has('CONTENT','PUBLISH')")
    @PostMapping("/{id}/archive")
    public ResponseEntity<ApiResponse<ContentResponse>> archive(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.archive(id, principal.userId()), "콘텐츠가 아카이브되었습니다."));
    }

    @Operation(summary = "결재 신청", description = "활성 작업 리비전을 PENDING_APPROVAL로 전환합니다.")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PostMapping("/{id}/workflow/submit")
    public ResponseEntity<ApiResponse<ContentResponse>> submitForApproval(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.submitForApproval(id, principal.userId()), "승인 요청이 접수되었습니다."));
    }

    @Operation(summary = "결재 반려", description = "승인 대기 중인 작업 리비전을 REJECTED로 전환합니다.")
    @PreAuthorize("@perm.has('CONTENT','APPROVE')")
    @PostMapping("/{id}/workflow/reject")
    public ResponseEntity<ApiResponse<ContentResponse>> rejectPending(
            @PathVariable @Positive Long id,
            @RequestParam(value = "comment", required = false) String comment,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.rejectPending(id, principal.userId(), comment), "승인 요청이 반려되었습니다."));
    }

    @Operation(summary = "결재 승인", description = "승인 대기 중인 작업 리비전을 머지해 라이브에 반영합니다.")
    @PreAuthorize("@perm.has('CONTENT','APPROVE')")
    @PostMapping("/{id}/workflow/approve")
    public ResponseEntity<ApiResponse<ContentResponse>> approvePending(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.approvePending(id, principal.userId()), "승인 요청이 반영되었습니다."));
    }

    @Operation(summary = "라이브-작업본 비교", description = "현재 라이브 본문과 활성 리비전 스냅샷을 함께 반환합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/diff")
    public ResponseEntity<ApiResponse<ContentDiffResponse>> diff(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.getDiff(id)));
    }

    @Operation(summary = "리비전 이력 목록", description = "버전 최신순 페이지네이션.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/revisions")
    public ResponseEntity<ApiResponse<SearchResult<ContentRevisionResponse>>> listRevisions(
            @PathVariable @Positive Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(contentRevisionService.listRevisions(id, page, size)));
    }

    @Operation(summary = "리비전 비교", description = "두 리비전 스냅샷을 함께 반환합니다.")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/revisions/diff")
    public ResponseEntity<ApiResponse<ContentRevisionDiffResponse>> diffRevisions(
            @PathVariable @Positive Long id,
            @RequestParam("fromRevisionId") @Positive Long fromRevisionId,
            @RequestParam("toRevisionId") @Positive Long toRevisionId) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentRevisionService.diffRevisions(id, fromRevisionId, toRevisionId)));
    }

    @Operation(summary = "리비전 단건 조회")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    @GetMapping("/{id}/revisions/{revisionId}")
    public ResponseEntity<ApiResponse<ContentRevisionResponse>> getRevision(
            @PathVariable @Positive Long id,
            @PathVariable @Positive Long revisionId) {
        return ResponseEntity.ok(ApiResponse.ok(contentRevisionService.getRevision(id, revisionId)));
    }

    @Operation(summary = "리비전 복원",
            description = "과거 스냅샷을 새 작업 리비전으로 복사합니다. 발행은 평소 승인·발행 경로를 거칩니다.")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    @PostMapping("/{id}/revisions/{revisionId}/restore")
    public ResponseEntity<ApiResponse<ContentResponse>> restoreRevision(
            @PathVariable @Positive Long id,
            @PathVariable @Positive Long revisionId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                contentRevisionService.restoreRevision(id, revisionId, principal.userId()), "리비전이 복원되었습니다."));
    }

}
