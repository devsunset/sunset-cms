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

@Tag(name = "Assets", description = "자산 메타데이터 스키마 API")
@RestController
@RequestMapping("/api/assets")
@Validated
@RequiredArgsConstructor
public class AssetMetadataSchemaController {

    private final AssetService assetService;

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
}
