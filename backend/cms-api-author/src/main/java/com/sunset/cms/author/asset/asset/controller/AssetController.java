package com.sunset.cms.author.asset.asset.controller;

import com.sunset.cms.author.asset.asset.dto.response.AssetVersionUploadUrlResponse;

import com.sunset.cms.author.asset.asset.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetResizeRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetBulkIdsRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetBulkTagsRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionCompleteRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionMakeCurrentRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetWorkflowRejectRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetAccessibleGroupsResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetBulkResultResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFacetsResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionItemResponse;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.asset.asset.service.AssetService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Assets", description = "자산 업로드/관리 API")
@RestController
@RequestMapping("/api/assets")
@Validated
@RequiredArgsConstructor
public class AssetController {

    /** 목록·휴지통 등 페이지당 최대 행 수. 서비스 부하·메모리 보호용 상한. */
    private static final int MAX_PAGE_SIZE = 100;

    private final AssetService assetService;

    /**
     * 로그인 사용자가 자산 목록·업로드 시 선택할 수 있는 <b>저장소 그룹</b> 코드와 표시명을 반환합니다.
     * SUPER_ADMIN은 전체 활성 그룹, 그 외는 멤버십이 있는 그룹만 노출됩니다.
     */
    @Operation(
            summary = "접근 가능한 그룹 코드 목록",
            description = "SUPER_ADMIN은 전체 활성 그룹, 그 외 사용자는 멤버십 기준. 응답의 groups에 저장소 표시명(name)이 포함된다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/accessible-groups")
    public ResponseEntity<ApiResponse<AssetAccessibleGroupsResponse>> accessibleGroups(
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAccessibleGroupCodes(authentication)));
    }

    /**
     * 왼쪽 탐색기용 <b>폴더 트리</b>: 그룹 → (부서) → 연·월·일 계층과 일 단위 건수를 반환합니다.
     *
     * @param groupCode 특정 그룹만 볼 때(선택). 없으면 권한 범위 내 전체
     */
    @Operation(summary = "폴더 트리 조회", description = "그룹/부서/년/월/일 계층 구조를 day 단위 카운트로 제공한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/folders")
    public ResponseEntity<ApiResponse<List<AssetFolderNodeResponse>>> folders(
            @RequestParam(required = false) String groupCode,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findFolders(groupCode, authentication)));
    }

    /**
     * 업로드 폼·검증에 사용할 <b>메타데이터 스키마</b>를 MIME 타입으로 해석합니다(exact → prefix → default 순).
     */
    @Operation(summary = "메타데이터 스키마 Resolve", description = "mimeType 기준으로 스키마를 resolve(exact > prefix > default)한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/metadata-schemas/resolve")
    public ResponseEntity<ApiResponse<AssetMetadataSchemaResolveResponse>> resolveMetadataSchema(
            @RequestParam(required = false) String mimeType,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.resolveMetadataSchema(mimeType, authentication)));
    }


    /**
     * 자산 <b>목록 검색</b>(페이징·다중 필터·정렬). 필터 키는 쿼리 DTO와 동일해야 하며, 날짜 범위는 서비스에서 end-exclusive로 해석될 수 있습니다.
     */
    @Operation(summary = "자산 목록 조회", description = "페이징·필터를 지원한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResultResponse<AssetResponse>>> list(
            @ModelAttribute AssetListFilterRequest filter, Authentication authentication) {
        AssetListFilterRequest effective = filter.withClampedPaging(MAX_PAGE_SIZE);
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAssets(effective, authentication)));
    }

    /**
     * 목록과 동일 조건에서 <b>Facet 집계</b>(건수 분포)를 반환합니다. 필터 UI의 카운트 표시에 사용합니다.
     */
    @Operation(summary = "자산 목록 Facet 집계", description = "현재 조건에 대한 facet count를 반환한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/facets")
    public ResponseEntity<ApiResponse<AssetFacetsResponse>> facets(
            @ModelAttribute AssetListFilterRequest filter, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAssetFacets(filter, authentication)));
    }

    /**
     * 스토리지 업로드가 끝난 뒤 <b>자산 마스터 레코드 생성</b>. {@code fileKey}·메타데이터는 서비스에서 검증·정규화됩니다.
     */
    @Operation(summary = "자산 메타데이터 등록", description = "업로드가 완료된 fileKey를 기준으로 DB에 자산 정보를 등록한다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','CREATE')")
    @PostMapping
    public ResponseEntity<ApiResponse<AssetResponse>> create(
            @Valid @RequestBody AssetCreateRequest request,
            Authentication authentication) {
        // 업로드 본문(fileKey/metadata)은 서비스 계층에서 sanitize/권한검증 후 저장한다.
        AssetResponse created = assetService.create(request, authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, "자산이 등록되었습니다."));
    }

    /**
     * 자산 <b>단건 상세</b>. 두 번째 인자는 서비스 시그니처 호환용(추가 옵션)으로 {@code null}을 전달합니다.
     */
    @Operation(summary = "자산 상세 조회")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<AssetResponse>> getById(
            @PathVariable @Positive long id,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findById(id, authentication)));
    }

    /**
     * 원본 파일 미리보기·다운로드를 위해 <b>302 Found</b>로 스토리지 접근 URL을 넘깁니다.
     * S3는 Presigned GET, 로컬은 Author 서명 GET({@code /api/storage/content})입니다.
     *
     * @param httpRequest Location URL 절대 경로 생성 시 사용
     */
    @Operation(summary = "원본 다운로드 URL로 리다이렉트", description = "302 Location에 S3 presigned GET 또는 로컬 Author 서명 GET URL을 담는다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/{id}/original")
    public ResponseEntity<Void> redirectToOriginal(
            @PathVariable @Positive long id,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String url = assetService.buildPresignedOriginalUrl(id, authentication, httpRequest);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(url)).build();
    }

    /**
     * 생성된 렌디션(또는 모바일 전용 원본)에 대해 동일하게 <b>302</b>로 스토리지 URL을 반환합니다.
     * {@code variant} 형식(예: {@code 640.webp})은 서비스에서 해석하며, 없으면 원본으로 폴백할 수 있습니다.
     *
     * @param httpRequest Location URL 절대 경로 생성 시 사용
     */
    @Operation(
            summary = "리사이즈·파생 이미지 저장",
            description = "원본 비율 유지 리사이즈 결과를 원본과 동일 디렉터리에 저장하고 technical_metadata.derivatives에 추가합니다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PostMapping("/{id}/resize")
    public ResponseEntity<ApiResponse<AssetResponse>> resizeAssetDerivative(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetResizeRequest request,
            Authentication authentication) {
        AssetResponse updated = assetService.resizeAssetDerivative(id, request, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "리사이즈 파생이 저장되었습니다."));
    }

    @Operation(summary = "렌디션 다운로드 URL로 리다이렉트", description = "variant 예: 640.webp. 렌디션이 없으면 원본으로 폴백한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/{id}/renditions/{variant:.+}")
    public ResponseEntity<Void> redirectToRendition(
            @PathVariable @Positive long id,
            @PathVariable String variant,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String url = assetService.buildPresignedRenditionUrl(id, variant, authentication, httpRequest);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(url)).build();
    }

    /**
     * 자산 메타데이터 <b>부분 수정</b>(제목·태그·승인 상태 등). 파일 바이너리 자체는 버전 API로 교체합니다.
     */
    @Operation(summary = "자산 메타데이터 수정")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<AssetResponse>> update(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetUpdateRequest request,
            Authentication authentication) {
        AssetResponse updated = assetService.update(id, request, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "자산이 수정되었습니다."));
    }

    @Operation(summary = "자산 심의 상신", description = "approval_status가 PENDING 또는 REJECTED일 때 SUBMITTED(심의 대기)로 전환합니다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PostMapping("/{id}/workflow/submit")
    public ResponseEntity<ApiResponse<AssetResponse>> submitWorkflow(
            @PathVariable @Positive long id, Authentication authentication) {
        AssetResponse updated = assetService.submitWorkflow(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "심의 상신되었습니다."));
    }

    @Operation(summary = "자산 심의 승인", description = "SUBMITTED → APPROVED")
    @PreAuthorize("@perm.has('ASSET_COMPLIANCE','UPDATE')")
    @PostMapping("/{id}/workflow/approve")
    public ResponseEntity<ApiResponse<AssetResponse>> approveWorkflow(
            @PathVariable @Positive long id, Authentication authentication) {
        AssetResponse updated = assetService.approveWorkflow(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "심의 승인되었습니다."));
    }

    @Operation(summary = "자산 심의 반려", description = "SUBMITTED → REJECTED")
    @PreAuthorize("@perm.has('ASSET_COMPLIANCE','UPDATE')")
    @PostMapping("/{id}/workflow/reject")
    public ResponseEntity<ApiResponse<AssetResponse>> rejectWorkflow(
            @PathVariable @Positive long id,
            @RequestBody(required = false) AssetWorkflowRejectRequest request,
            Authentication authentication) {
        String comment = request == null ? null : request.comment();
        AssetResponse updated = assetService.rejectWorkflow(id, comment, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "심의 반려되었습니다."));
    }

    @Operation(summary = "자산 심의 상신 취소", description = "SUBMITTED → PENDING")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PostMapping("/{id}/workflow/withdraw")
    public ResponseEntity<ApiResponse<AssetResponse>> withdrawWorkflow(
            @PathVariable @Positive long id, Authentication authentication) {
        AssetResponse updated = assetService.withdrawWorkflow(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "상신이 취소되었습니다."));
    }

    @Operation(summary = "자산 심의 이력", description = "최근 심의 로그(최대 100건)")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/{id}/workflow/logs")
    public ResponseEntity<ApiResponse<List<AssetApprovalLogResponse>>> workflowLogs(
            @PathVariable @Positive long id, Authentication authentication) {
        List<AssetApprovalLogResponse> logs = assetService.listWorkflowLogs(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(logs));
    }

    /**
     * 목록과 동일 필터로 자산 목록을 <b>Excel(XLSX)</b>로 스트리밍합니다. 대용량은 서비스에서 행 상한·CSV 분기를 할 수 있습니다.
     * 응답 본문은 {@link HttpServletResponse}에 직접 기록되므로 {@link ApiResponse} 래퍼가 아닙니다.
     */
    @Operation(summary = "자산 Excel 내보내기", description = "선택된 폴더 범위를 XLSX로 내보낸다.")
    @PreAuthorize("@perm.has('ASSET_LIST','EXPORT_EXCEL') or @perm.has('ASSET','EXPORT_EXCEL')")
    @GetMapping("/export")
    public void exportXlsx(
            @ModelAttribute AssetListFilterRequest filter,
            Authentication authentication,
            HttpServletResponse response)
            throws IOException {
        assetService.exportXlsx(filter, authentication, response);
    }

    /**
     * 자산을 <b>소프트 삭제</b>(휴지통 이동). 스토리지 오브젝트 삭제 정책은 서비스·설정에 따릅니다.
     */
    @Operation(summary = "자산 삭제", description = "DB 삭제 후 S3 오브젝트를 삭제한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE') or @perm.has('ASSET','DELETE')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable @Positive long id,
            Authentication authentication) {
        assetService.delete(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    /**
     * 휴지통 자산 <b>목록</b>. 일반 목록과 동일한 필터·페이징 상한을 적용합니다.
     */
    @Operation(summary = "삭제 자산 목록 조회", description = "삭제된 자산 목록을 페이징·필터로 조회한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','READ')")
    @GetMapping("/trash")
    public ResponseEntity<ApiResponse<SearchResultResponse<AssetResponse>>> trashList(
            @ModelAttribute AssetListFilterRequest filter, Authentication authentication) {
        AssetListFilterRequest effective = filter.withClampedPaging(MAX_PAGE_SIZE);
        return ResponseEntity.ok(ApiResponse.ok(assetService.findTrashAssets(effective, authentication)));
    }

    /**
     * 휴지통에서 자산을 <b>복구</b>합니다.
     */
    @Operation(summary = "삭제 자산 복구")
    @PreAuthorize("@perm.has('ASSET_TRASH','UPDATE')")
    @PostMapping("/{id}/restore")
    public ResponseEntity<ApiResponse<Void>> restore(
            @PathVariable @Positive long id,
            Authentication authentication) {
        assetService.restore(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    /**
     * 선택 ID들에 대해 소프트 삭제를 <b>일괄</b> 수행합니다. 성공·실패 ID가 응답에 나뉩니다.
     */
    @Operation(summary = "자산 일괄 삭제", description = "부분 성공/실패를 함께 반환한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE') or @perm.has('ASSET','DELETE')")
    @PostMapping("/bulk/delete")
    public ResponseEntity<ApiResponse<AssetBulkResultResponse>> bulkDelete(
            @Valid @RequestBody AssetBulkIdsRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.bulkDelete(request.ids(), authentication)));
    }

    /**
     * 휴지통 항목 <b>일괄 복구</b>.
     */
    @Operation(summary = "삭제 자산 일괄 복구", description = "부분 성공/실패를 함께 반환한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','UPDATE')")
    @PostMapping("/bulk/restore")
    public ResponseEntity<ApiResponse<AssetBulkResultResponse>> bulkRestore(
            @Valid @RequestBody AssetBulkIdsRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.bulkRestore(request.ids(), authentication)));
    }

    /**
     * 휴지통 항목 <b>영구 삭제</b>(DB 및 스토리지 정리). 복구 불가에 가깝습니다.
     */
    @Operation(summary = "삭제 자산 일괄 영구삭제", description = "부분 성공/실패를 함께 반환한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE') or @perm.has('ASSET','DELETE')")
    @PostMapping("/bulk/purge")
    public ResponseEntity<ApiResponse<AssetBulkResultResponse>> bulkPurge(
            @Valid @RequestBody AssetBulkIdsRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.bulkPurge(request.ids(), authentication)));
    }

    /**
     * 선택 자산들의 <b>태그 집합에 추가</b>(병합).
     */
    @Operation(summary = "자산 태그 일괄 추가", description = "선택한 자산들의 tags에 태그를 병합한다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PostMapping("/bulk/tags/add")
    public ResponseEntity<ApiResponse<AssetBulkResultResponse>> bulkAddTags(
            @Valid @RequestBody AssetBulkTagsRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.bulkAddTags(
                request.ids(),
                request.tags(),
                authentication
        )));
    }

    /**
     * 선택 자산들에서 <b>태그 제거</b>.
     */
    @Operation(summary = "자산 태그 일괄 제거", description = "선택한 자산들의 tags에서 태그를 제거한다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE') or @perm.has('ASSET','UPDATE')")
    @PostMapping("/bulk/tags/remove")
    public ResponseEntity<ApiResponse<AssetBulkResultResponse>> bulkRemoveTags(
            @Valid @RequestBody AssetBulkTagsRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.bulkRemoveTags(
                request.ids(),
                request.tags(),
                authentication
        )));
    }

    /**
     * 단건 <b>영구 삭제</b>(휴지통에서 제거). 스토리지 prefix 삭제 등은 서비스에서 수행합니다.
     */
    @Operation(summary = "삭제 자산 영구삭제", description = "휴지통에 있는 자산을 DB/스토리지에서 완전 삭제한다.")
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE') or @perm.has('ASSET','DELETE')")
    @DeleteMapping("/{id}/purge")
    public ResponseEntity<ApiResponse<Void>> purge(
            @PathVariable @Positive long id,
            Authentication authentication) {
        assetService.purge(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    /**
     * 비동기 렌디션 파이프라인이 실패했거나 중단된 자산에 대해 <b>재처리</b>를 큐에 요청합니다.
     */
    @Operation(
            summary = "렌디션 재처리 요청",
            description = "자산이 존재하면 processing_state를 PROCESSING으로 두고 비동기 렌디션 파이프라인을 재요청한다. "
                    + "이전 상태(FAILED/PROCESSING/PROCESSED 등)와 무관하게 호출 가능(ASSET_VERSION UPDATE).")
    @PreAuthorize("@perm.has('ASSET_VERSION','UPDATE')")
    @PostMapping("/{id}/renditions/reprocess")
    public ResponseEntity<ApiResponse<AssetResponse>> reprocessRenditions(
            @PathVariable @Positive long id,
            Authentication authentication) {
        AssetResponse updated = assetService.reprocessRenditions(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated));
    }
}
