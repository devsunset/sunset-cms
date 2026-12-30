package com.sunset.cms.author.content.deploy.controller;

import com.sunset.cms.author.content.deploy.dto.request.DeployApproveRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCancelRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCheckRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCreateRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployRejectRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployRequestsByContentRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployQueueListInternalRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployCheckResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployCreateResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployLatestRequestByContentResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployListResponse;
import com.sunset.cms.author.content.deploy.service.DeployService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * DeployController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Deploy", description = "발행 신청·취소(결재 기안) API")
@RestController
@RequestMapping("/api/admin/content/deploy")
@Validated
@RequiredArgsConstructor
public class DeployController {

    private final DeployService deployService;

    @Operation(summary = "발행 신청 전 메타데이터 체크", description = "SEO/GEO 메타데이터를 실제 콘텐츠 기준으로 판정한다. 경고만 내며 배포를 차단하지 않는다.")
    @PostMapping("/check")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    public ResponseEntity<ApiResponse<List<DeployCheckResponse>>> check(
            @Valid @RequestBody DeployCheckRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(deployService.checkMetadata(request)));
    }

    @Operation(summary = "콘텐츠별 최신 발행요청 상태 조회", description = "각 콘텐츠 ID에 대해 최신 발행/취소 요청 1건의 상태를 반환합니다.")
    @PostMapping("/requests/by-content")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    public ResponseEntity<ApiResponse<List<DeployLatestRequestByContentResponse>>> latestRequestsByContent(
            @Valid @RequestBody DeployRequestsByContentRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(deployService.latestRequestsByContentIds(request)));
    }

    @Operation(summary = "발행 신청 생성(단건/다건)")
    @PostMapping
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    public ResponseEntity<ApiResponse<DeployCreateResponse>> create(
            @Valid @RequestBody DeployCreateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        DeployCreateResponse created = deployService.create(principal.userId(), principal.displayName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, "발행 신청이 접수되었습니다."));
    }

    @Operation(summary = "내가 요청한 발행 신청 목록")
    @GetMapping
    @PreAuthorize("@perm.has('CONTENT','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<DeployListResponse>>> listMyRequested(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(deployService.listMyRequested(principal.userId(), page, size, status)));
    }

    @Operation(summary = "발행 결재 큐 요약", description = "요청 유형·기간·요청자명·콘텐츠 제목·승인자명·결재단계 검색 조건에 맞는 건을 상태별로 집계합니다(상태 필터는 적용하지 않음).")
    @GetMapping("/queue/summary")
    @PreAuthorize("@perm.has('CONTENT_DEPLOY','READ')")
    public ResponseEntity<ApiResponse<DeployQueueSummaryResponse>> queueSummary(
            @RequestParam(required = false) String requestType,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime requestedFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime requestedTo,
            @RequestParam(required = false) String requesterQuery,
            @RequestParam(required = false) String contentTitleQuery,
            @RequestParam(required = false) String approverNameQuery,
            @RequestParam(required = false) Integer stageNo,
            @RequestParam(defaultValue = "false") boolean myRequested,
            @RequestParam(defaultValue = "false") boolean myApprovals,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String requestedByUserId = myRequested ? principal.userId() : null;
        String currentApproverUserId = myApprovals ? principal.userId() : null;
        DeployQueueListInternalRequest query = new DeployQueueListInternalRequest(
                0,
                0,
                null,
                requestType,
                priority,
                requestedFrom,
                requestedTo,
                requesterQuery,
                contentTitleQuery,
                approverNameQuery,
                stageNo,
                requestedByUserId,
                currentApproverUserId,
                null,
                null);
        return ResponseEntity.ok(
                ApiResponse.ok(
                        deployService.summarizeQueue(query)));
    }

    @Operation(summary = "발행 결재 큐 목록", description = "전체 발행·발행 취소 신청을 검색합니다. 콘텐츠 제목·승인자명은 부분 일치로 필터합니다.")
    @GetMapping("/queue")
    @PreAuthorize("@perm.has('CONTENT_DEPLOY','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<DeployListResponse>>> queue(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String requestType,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime requestedFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime requestedTo,
            @RequestParam(required = false) String requesterQuery,
            @RequestParam(required = false) String contentTitleQuery,
            @RequestParam(required = false) String approverNameQuery,
            @RequestParam(required = false) Integer stageNo,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "false") boolean myRequested,
            @RequestParam(defaultValue = "false") boolean myApprovals,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String requestedByUserId = myRequested ? principal.userId() : null;
        String currentApproverUserId = myApprovals ? principal.userId() : null;
        DeployQueueListInternalRequest query = new DeployQueueListInternalRequest(
                page,
                size,
                status,
                requestType,
                priority,
                requestedFrom,
                requestedTo,
                requesterQuery,
                contentTitleQuery,
                approverNameQuery,
                stageNo,
                requestedByUserId,
                currentApproverUserId,
                sortBy,
                sortDir);
        return ResponseEntity.ok(
                ApiResponse.ok(
                        deployService.searchQueue(query)));
    }

    @Operation(summary = "발행 신청 취소(요청자)")
    @PostMapping("/{id}/cancel")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> cancelMyRequest(
            @PathVariable("id") long id,
            @RequestBody DeployCancelRequest body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        deployService.cancelMyRequest(principal.userId(), principal.displayName(), id, body.comment());
        return ResponseEntity.ok(ApiResponse.ok(null, "발행 신청이 취소되었습니다."));
    }

    @Operation(summary = "발행 결재 상세(단계·이력·액션 가능 여부)")
    @GetMapping("/{id:\\d+}")
    @PreAuthorize("@perm.has('CONTENT_DEPLOY','READ')")
    public ResponseEntity<ApiResponse<DeployDetailResponse>> getDeployDetail(
            @PathVariable("id") long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(deployService.getDeployDetail(id, principal.userId())));
    }

    @Operation(summary = "발행 결재 승인(현재 단계 결재자)")
    @PostMapping("/{id:\\d+}/approve")
    @PreAuthorize("@perm.has('CONTENT_DEPLOY','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> approveDeploy(
            @PathVariable("id") long id,
            @RequestBody(required = false) DeployApproveRequest body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String comment = body != null ? body.comment() : null;
        deployService.approveDeployRequest(principal.userId(), principal.displayName(), id, comment);
        return ResponseEntity.ok(ApiResponse.ok(null, "승인 처리되었습니다."));
    }

    @Operation(summary = "발행 결재 반려(현재 단계 결재자)")
    @PostMapping("/{id:\\d+}/reject")
    @PreAuthorize("@perm.has('CONTENT_DEPLOY','UPDATE')")
    public ResponseEntity<ApiResponse<Void>> rejectDeploy(
            @PathVariable("id") long id,
            @Valid @RequestBody DeployRejectRequest body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        deployService.rejectDeployRequest(principal.userId(), principal.displayName(), id, body.comment());
        return ResponseEntity.ok(ApiResponse.ok(null, "반려 처리되었습니다."));
    }
}
