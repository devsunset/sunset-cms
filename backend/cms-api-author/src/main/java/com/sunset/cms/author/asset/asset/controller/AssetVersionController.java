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

@Tag(name = "Assets", description = "자산 버전 API")
@RestController
@RequestMapping("/api/assets")
@Validated
@RequiredArgsConstructor
public class AssetVersionController {

    private final AssetService assetService;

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
    public ResponseEntity<ApiResponse<AssetVersionUploadUrlResponse>> createVersionUploadUrl(
            @PathVariable @Positive long id,
            @RequestParam String filename,
            @RequestParam(required = false) String contentType,
            @RequestParam(required = false) String comment,
            @RequestParam(defaultValue = "0") long fileSize,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.createVersionUploadUrl(id, filename, contentType, comment, fileSize, authentication, httpRequest)));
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
}
