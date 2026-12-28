package com.sunset.cms.author.assets.controller;

import com.sunset.cms.author.assets.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.assets.dto.request.AssetCreateRequest;
import com.sunset.cms.author.assets.dto.request.AssetResizeRequest;
import com.sunset.cms.author.assets.dto.request.AssetBulkIdsRequest;
import com.sunset.cms.author.assets.dto.request.AssetBulkTagsRequest;
import com.sunset.cms.author.assets.dto.request.AssetUpdateRequest;
import com.sunset.cms.author.assets.dto.request.AssetVersionCompleteRequest;
import com.sunset.cms.author.assets.dto.request.AssetVersionMakeCurrentRequest;
import com.sunset.cms.author.assets.dto.request.AssetWorkflowRejectRequest;
import com.sunset.cms.author.assets.dto.response.AssetApprovalLogResponse;
import com.sunset.cms.author.assets.dto.response.AssetAccessibleGroupsResponse;
import com.sunset.cms.author.assets.dto.response.AssetBulkResultResponse;
import com.sunset.cms.author.assets.dto.response.AssetFacetsResponse;
import com.sunset.cms.author.assets.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.assets.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.assets.dto.response.AssetResponse;
import com.sunset.cms.author.assets.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.assets.dto.response.AssetVersionItemResponse;
import com.sunset.cms.author.assets.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.assets.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.assets.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.assets.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.assets.service.AssetService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResult;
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

/**
 * AssetController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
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
     * 자산의 <b>버전 이력</b> 목록(요약)을 최신 순으로 조회합니다.
     */
    @Operation(summary = "자산 버전 목록", description = "선택한 자산의 버전 히스토리를 최신 순으로 조회한다.")
    @PreAuthorize("@perm.has('ASSET_VERSION','READ')")
    @GetMapping("/{id}/versions")
    public ResponseEntity<ApiResponse<List<AssetVersionItemResponse>>> versions(
            @PathVariable @Positive long id,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAssetVersions(id, authentication)));
    }

    /**
     * 특정 버전 번호의 <b>스냅샷 상세</b>(fileKey, 메타데이터 등)를 조회합니다.
     */
    @Operation(summary = "자산 버전 상세", description = "버전 번호 기준으로 버전 스냅샷을 조회한다.")
    @PreAuthorize("@perm.has('ASSET_VERSION','READ')")
    @GetMapping("/{id}/versions/{versionNo}")
    public ResponseEntity<ApiResponse<AssetVersionDetailResponse>> versionDetail(
            @PathVariable @Positive long id,
            @PathVariable @Positive int versionNo,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAssetVersionDetail(id, versionNo, authentication)));
    }

    /**
     * 특정 버전 원본 파일 미리보기·다운로드를 위해 <b>302 Found</b>로 스토리지 접근 URL을 넘깁니다.
     * 현재 마스터의 {@link #redirectToOriginal(long, Authentication, HttpServletRequest)} 와 동일하게 동작하되,
     * 해당 버전 스냅샷의 {@code file_key}를 사용합니다.
     */
    @Operation(summary = "버전 원본 다운로드 URL로 리다이렉트", description = "302 Location에 해당 버전 file_key 기준 presigned 또는 서명 GET URL을 담는다.")
    @PreAuthorize("@perm.has('ASSET_VERSION','READ')")
    @GetMapping("/{id}/versions/{versionNo}/original")
    public ResponseEntity<Void> redirectToVersionOriginal(
            @PathVariable @Positive long id,
            @PathVariable @Positive int versionNo,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String url = assetService.buildPresignedVersionOriginalUrl(id, versionNo, authentication, httpRequest);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(url)).build();
    }

    /**
     * storageUuid 기반 고정 URL(Author 전용). 브라우저는 항상 같은 경로로 접근하며, 서버가 현재 스냅샷 기준으로 302 Location을 내려준다.
     */
    @Operation(summary = "storageUuid 리소스 다운로드 URL로 리다이렉트", description = "302 redirect to presigned/signed GET URL. storageUuid = spec {filekey} (32 hex); **current** snapshot bytes for resourcePath.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping("/by-storage/{storageUuid}/{resourcePath}")
    public ResponseEntity<Void> redirectByStorageUuid(
            @PathVariable String storageUuid,
            @PathVariable String resourcePath,
            Authentication authentication,
            HttpServletRequest httpRequest
    ) {
        String url = assetService.buildPresignedUrlByStorageUuid(storageUuid, resourcePath, authentication, httpRequest);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(url)).build();
    }

    /**
     * 새 버전 원본을 스토리지에 올리기 위한 <b>업로드 URL</b>과 대상 {@code fileKey}, 다음 {@code versionNo}를 발급합니다.
     * 클라이언트는 응답의 URL에 PUT한 뒤 {@link #completeVersionUpload}로 DB를 확정합니다.
     *
     * @param httpRequest 절대 다운로드·업로드 URL 생성 시 Host·스킴 판별({@code storage.public-base-url} 보조)
     */
    @Operation(summary = "자산 버전 업로드 URL 발급", description = "새 버전 원본 업로드용 URL(S3 presigned 또는 로컬 Author 서명 URL).")
    @PreAuthorize("@perm.has('ASSET_VERSION','CREATE')")
    @PostMapping("/{id}/versions/upload-url")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createVersionUploadUrl(
            @PathVariable @Positive long id,
            @RequestParam String filename,
            @RequestParam(required = false) String contentType,
            @RequestParam(required = false) String comment,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.createVersionUploadUrl(id, filename, contentType, comment, authentication, httpRequest)));
    }

    /**
     * 스토리지 PUT 완료 후 호출하여 <b>버전 행을 삽입</b>하고, 옵션으로 현재 버전을 전환합니다.
     */
    @Operation(summary = "자산 버전 업로드 완료", description = "업로드 완료 후 버전 레코드를 생성하고(옵션) 현재 버전을 전환한다.")
    @PreAuthorize("@perm.has('ASSET_VERSION','CREATE')")
    @PostMapping("/{id}/versions/complete")
    public ResponseEntity<ApiResponse<AssetVersionDetailResponse>> completeVersionUpload(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetVersionCompleteRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.completeVersionUpload(id, request, authentication)));
    }

    /**
     * 과거 버전을 <b>현재 버전</b>으로 되돌립니다. 비즈니스 규칙상 새 버전 행으로 기록될 수 있습니다.
     */
    @Operation(summary = "자산 버전 현재 전환(롤백)", description = "특정 버전을 현재 버전으로 전환한다(전환 이력은 신규 버전으로 기록).")
    @PreAuthorize("@perm.has('ASSET_VERSION','UPDATE')")
    @PostMapping("/{id}/versions/{versionNo}/make-current")
    public ResponseEntity<ApiResponse<AssetVersionDetailResponse>> makeCurrent(
            @PathVariable @Positive long id,
            @PathVariable @Positive int versionNo,
            @RequestBody(required = false) AssetVersionMakeCurrentRequest request,
            Authentication authentication) {
        String comment = request == null ? null : request.comment();
        return ResponseEntity.ok(ApiResponse.ok(assetService.makeVersionCurrent(id, versionNo, comment, authentication)));
    }

    /**
     * 자산 메타데이터 스키마 <b>전체 목록</b>(관리자). 업로드 폼 필드 정의의 마스터 데이터입니다.
     */
    @Operation(summary = "메타데이터 스키마 목록(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','READ')")
    @GetMapping("/metadata-schemas")
    public ResponseEntity<ApiResponse<List<AssetMetadataSchemaAdminResponse>>> listMetadataSchemas(
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findAllMetadataSchemas(authentication)));
    }

    /**
     * 메타데이터 스키마 <b>단건 상세</b>(관리자).
     */
    @Operation(summary = "메타데이터 스키마 상세(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','READ')")
    @GetMapping("/metadata-schemas/{id}")
    public ResponseEntity<ApiResponse<AssetMetadataSchemaAdminResponse>> getMetadataSchema(
            @PathVariable @Positive long id,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.findMetadataSchemaById(id, authentication)));
    }

    /**
     * 메타데이터 스키마 <b>신규 생성</b>(관리자). HTTP 201과 함께 생성된 리소스를 반환합니다.
     */
    @Operation(summary = "메타데이터 스키마 생성(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','CREATE')")
    @PostMapping("/metadata-schemas")
    public ResponseEntity<ApiResponse<AssetMetadataSchemaAdminResponse>> createMetadataSchema(
            @Valid @RequestBody AssetMetadataSchemaCreateRequest request,
            Authentication authentication) {
        AssetMetadataSchemaAdminResponse created = assetService.createMetadataSchema(request, authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, "스키마가 생성되었습니다."));
    }

    /**
     * 메타데이터 스키마 <b>수정</b>(관리자).
     */
    @Operation(summary = "메타데이터 스키마 수정(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','UPDATE')")
    @PatchMapping("/metadata-schemas/{id}")
    public ResponseEntity<ApiResponse<AssetMetadataSchemaAdminResponse>> updateMetadataSchema(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetMetadataSchemaUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.updateMetadataSchema(id, request, authentication), "스키마가 수정되었습니다."));
    }

    /**
     * 메타데이터 스키마 <b>삭제</b>(관리자). 연관 필드 정책은 서비스에서 처리합니다.
     */
    @Operation(summary = "메타데이터 스키마 삭제(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','DELETE')")
    @DeleteMapping("/metadata-schemas/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteMetadataSchema(
            @PathVariable @Positive long id,
            Authentication authentication) {
        assetService.deleteMetadataSchema(id, authentication);
        return ResponseEntity.ok(ApiResponse.ok(null, "스키마가 삭제되었습니다."));
    }

    /**
     * 스키마에 속한 메타데이터 <b>필드 정의 생성</b>(관리자).
     */
    @Operation(summary = "메타데이터 필드 생성(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','CREATE')")
    @PostMapping("/metadata-schemas/{schemaId}/fields")
    public ResponseEntity<ApiResponse<AssetMetadataFieldResponse>> createMetadataField(
            @PathVariable @Positive long schemaId,
            @Valid @RequestBody AssetMetadataFieldCreateRequest request,
            Authentication authentication) {
        AssetMetadataFieldResponse created = assetService.createMetadataField(schemaId, request, authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, "필드가 생성되었습니다."));
    }

    /**
     * 메타데이터 필드 <b>수정</b>(관리자).
     */
    @Operation(summary = "메타데이터 필드 수정(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','UPDATE')")
    @PatchMapping("/metadata-schemas/{schemaId}/fields/{fieldId}")
    public ResponseEntity<ApiResponse<AssetMetadataFieldResponse>> updateMetadataField(
            @PathVariable @Positive long schemaId,
            @PathVariable @Positive long fieldId,
            @Valid @RequestBody AssetMetadataFieldUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.updateMetadataField(schemaId, fieldId, request, authentication), "필드가 수정되었습니다."));
    }

    /**
     * 메타데이터 필드 <b>삭제</b>(관리자).
     */
    @Operation(summary = "메타데이터 필드 삭제(관리자용)")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','DELETE')")
    @DeleteMapping("/metadata-schemas/{schemaId}/fields/{fieldId}")
    public ResponseEntity<ApiResponse<Void>> deleteMetadataField(
            @PathVariable @Positive long schemaId,
            @PathVariable @Positive long fieldId,
            Authentication authentication) {
        assetService.deleteMetadataField(schemaId, fieldId, authentication);
        return ResponseEntity.ok(ApiResponse.ok(null, "필드가 삭제되었습니다."));
    }

    /**
     * 자산 <b>목록 검색</b>(페이징·다중 필터·정렬). 필터 키는 쿼리 DTO와 동일해야 하며, 날짜 범위는 서비스에서 end-exclusive로 해석될 수 있습니다.
     */
    @Operation(summary = "자산 목록 조회", description = "페이징·필터를 지원한다.")
    @PreAuthorize("@perm.has('ASSET_LIST','READ')")
    @GetMapping
    public ResponseEntity<ApiResponse<SearchResult<AssetResponse>>> list(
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
    public ResponseEntity<ApiResponse<AssetResponse>> findById(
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
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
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
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<AssetResponse>> update(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetUpdateRequest request,
            Authentication authentication) {
        AssetResponse updated = assetService.update(id, request, authentication);
        return ResponseEntity.ok(ApiResponse.ok(updated, "자산이 수정되었습니다."));
    }

    @Operation(summary = "자산 심의 상신", description = "approval_status가 PENDING 또는 REJECTED일 때 SUBMITTED(심의 대기)로 전환합니다.")
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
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
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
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
    @PreAuthorize("@perm.has('ASSET_LIST','EXPORT_EXCEL')")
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
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE')")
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
    public ResponseEntity<ApiResponse<SearchResult<AssetResponse>>> trashList(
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
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE')")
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
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE')")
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
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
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
    @PreAuthorize("@perm.has('ASSET_EDIT','UPDATE')")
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
    @PreAuthorize("@perm.has('ASSET_TRASH','DELETE')")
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
