package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaCreateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetResizeRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetUpdateRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionCompleteRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetAccessibleGroupsResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetBulkResultResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFacetsResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaAdminResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaResolveResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionItemResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionUploadUrlResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 자산 애플리케이션 서비스 진입점.
 * 실제 처리는 역할별 서비스(생성·수정·버전·렌디션·심의·일괄·내보내기 등)에 위임하고,
 * 트랜잭션 경계는 각 구현 서비스 메서드가 가진다.
 */
@Service
@RequiredArgsConstructor
public class AssetService {

    private final AssetQueryService assetQueryService;
    private final AssetMetadataSchemaService assetMetadataSchemaService;
    private final AssetBulkService assetBulkService;
    private final AssetCreateService assetCreateService;
    private final AssetRenditionCallbackService assetRenditionCallbackService;
    private final AssetLookupService assetLookupService;
    private final AssetVersionService assetVersionService;
    private final AssetDownloadService assetDownloadService;
    private final AssetResizeService assetResizeService;
    private final AssetExportService assetExportService;
    private final AssetUpdateService assetUpdateService;
    private final AssetWorkflowService assetWorkflowService;
    private final AssetLifecycleService assetLifecycleService;

    @Transactional(readOnly = true)
    public AssetAccessibleGroupsResponse findAccessibleGroupCodes(Authentication authentication) {
        return assetQueryService.findAccessibleGroupCodes(authentication);
    }

    @Transactional(readOnly = true)
    public List<AssetFolderNodeResponse> findFolders(String groupCodeParam, Authentication authentication) {
        return assetQueryService.findFolders(groupCodeParam, authentication);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<AssetResponse> findAssets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findAssets(filter, authentication);
    }

    @Transactional(readOnly = true)
    public AssetFacetsResponse findAssetFacets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findAssetFacets(filter, authentication);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<AssetResponse> findTrashAssets(AssetListFilterRequest filter, Authentication authentication) {
        return assetQueryService.findTrashAssets(filter, authentication);
    }

    /** MIME 에 맞는 활성 스키마를 고르고 필드 정의를 반환합니다(자산 편집 폼용). */
    @Transactional(readOnly = true)
    public AssetMetadataSchemaResolveResponse resolveMetadataSchema(
            String mimeType,
            Authentication authentication) {
        return assetMetadataSchemaService.resolveMetadataSchema(mimeType, authentication);
    }

    @Transactional(readOnly = true)
    public List<AssetMetadataSchemaAdminResponse> findAllMetadataSchemas(Authentication authentication) {
        return assetMetadataSchemaService.findAllMetadataSchemas(authentication);
    }

    @Transactional(readOnly = true)
    public AssetMetadataSchemaAdminResponse findMetadataSchemaById(long id, Authentication authentication) {
        return assetMetadataSchemaService.findMetadataSchemaById(id, authentication);
    }

    public AssetMetadataSchemaAdminResponse createMetadataSchema(
            AssetMetadataSchemaCreateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.createMetadataSchema(request, authentication);
    }

    public AssetMetadataSchemaAdminResponse updateMetadataSchema(
            long id,
            AssetMetadataSchemaUpdateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.updateMetadataSchema(id, request, authentication);
    }

    public void deleteMetadataSchema(long id, Authentication authentication) {
        assetMetadataSchemaService.deleteMetadataSchema(id, authentication);
    }

    public AssetMetadataFieldResponse createMetadataField(
            long schemaId,
            AssetMetadataFieldCreateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.createMetadataField(schemaId, request, authentication);
    }

    public AssetMetadataFieldResponse updateMetadataField(
            long schemaId,
            long fieldId,
            AssetMetadataFieldUpdateRequest request,
            Authentication authentication) {
        return assetMetadataSchemaService.updateMetadataField(schemaId, fieldId, request, authentication);
    }

    public void deleteMetadataField(long schemaId, long fieldId, Authentication authentication) {
        assetMetadataSchemaService.deleteMetadataField(schemaId, fieldId, authentication);
    }

    public AssetBulkResultResponse bulkDelete(List<Long> ids, Authentication authentication) {
        return assetBulkService.bulkDelete(ids, authentication);
    }

    public AssetBulkResultResponse bulkRestore(List<Long> ids, Authentication authentication) {
        return assetBulkService.bulkRestore(ids, authentication);
    }

    public AssetBulkResultResponse bulkPurge(List<Long> ids, Authentication authentication) {
        return assetBulkService.bulkPurge(ids, authentication);
    }

    public AssetBulkResultResponse bulkAddTags(List<Long> ids, List<String> tags, Authentication authentication) {
        return assetBulkService.bulkAddTags(ids, tags, authentication);
    }

    public AssetBulkResultResponse bulkRemoveTags(List<Long> ids, List<String> tags, Authentication authentication) {
        return assetBulkService.bulkRemoveTags(ids, tags, authentication);
    }

    public AssetResponse create(AssetCreateRequest request, Authentication authentication) {
        return assetCreateService.create(request, authentication);
    }

    public AssetResponse applyRenditionCallback(long assetId, Map<String, Object> req) {
        return assetRenditionCallbackService.applyRenditionCallback(assetId, req);
    }

    public AssetResponse reprocessRenditions(long id, Authentication authentication) {
        return assetRenditionCallbackService.reprocessRenditions(id, authentication);
    }

    public AssetResponse findById(long id, Authentication authentication) {
        return assetLookupService.findById(id, authentication);
    }

    public AssetResponse findById(long id, String groupCodeParam, Authentication authentication) {
        return assetLookupService.findById(id, groupCodeParam, authentication);
    }

    public List<AssetVersionItemResponse> findAssetVersions(long assetId, Authentication authentication) {
        return assetVersionService.findAssetVersions(assetId, authentication);
    }

    public AssetVersionDetailResponse findAssetVersionDetail(long assetId, int versionNo, Authentication authentication) {
        return assetVersionService.findAssetVersionDetail(assetId, versionNo, authentication);
    }

    public AssetVersionUploadUrlResponse createVersionUploadUrl(
            long assetId,
            String filename,
            String contentType,
            String comment,
            long fileSize,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        return assetVersionService.createVersionUploadUrl(
                assetId, filename, contentType, comment, fileSize, authentication, httpRequest);
    }

    public AssetVersionDetailResponse completeVersionUpload(
            long assetId, AssetVersionCompleteRequest request, Authentication authentication) {
        return assetVersionService.completeVersionUpload(assetId, request, authentication);
    }

    public AssetVersionDetailResponse makeVersionCurrent(
            long assetId, int versionNo, String comment, Authentication authentication) {
        return assetVersionService.makeVersionCurrent(assetId, versionNo, comment, authentication);
    }

    public String buildPresignedOriginalUrl(long id, Authentication authentication, HttpServletRequest httpRequest) {
        return assetDownloadService.buildPresignedOriginalUrl(id, authentication, httpRequest);
    }

    public String buildPresignedUrlByStorageUuid(
            String storageUuid, String resourcePath, Authentication authentication, HttpServletRequest httpRequest) {
        return assetDownloadService.buildPresignedUrlByStorageUuid(
                storageUuid, resourcePath, authentication, httpRequest);
    }

    public String buildPresignedVersionOriginalUrl(
            long assetId, int versionNo, Authentication authentication, HttpServletRequest httpRequest) {
        return assetDownloadService.buildPresignedVersionOriginalUrl(assetId, versionNo, authentication, httpRequest);
    }

    public String buildPresignedRenditionUrl(
            long id, String variant, Authentication authentication, HttpServletRequest httpRequest) {
        return assetDownloadService.buildPresignedRenditionUrl(id, variant, authentication, httpRequest);
    }

    public AssetResponse resizeAssetDerivative(long id, AssetResizeRequest request, Authentication authentication) {
        return assetResizeService.resizeAssetDerivative(id, request, authentication);
    }

    public void exportXlsx(
            AssetListFilterRequest filter, Authentication authentication, HttpServletResponse response)
            throws IOException {
        assetExportService.exportXlsx(filter, authentication, response);
    }

    public AssetResponse update(long id, AssetUpdateRequest request, Authentication authentication) {
        return assetUpdateService.update(id, request, authentication);
    }

    public AssetResponse submitWorkflow(long id, Authentication authentication) {
        return assetWorkflowService.submitWorkflow(id, authentication);
    }

    public AssetResponse approveWorkflow(long id, Authentication authentication) {
        return assetWorkflowService.approveWorkflow(id, authentication);
    }

    public AssetResponse rejectWorkflow(long id, String comment, Authentication authentication) {
        return assetWorkflowService.rejectWorkflow(id, comment, authentication);
    }

    public AssetResponse withdrawWorkflow(long id, Authentication authentication) {
        return assetWorkflowService.withdrawWorkflow(id, authentication);
    }

    public List<AssetApprovalLogResponse> listWorkflowLogs(long id, Authentication authentication) {
        return assetWorkflowService.listWorkflowLogs(id, authentication);
    }

    public void delete(long id, Authentication authentication) {
        assetLifecycleService.delete(id, authentication);
    }

    public void restore(long id, Authentication authentication) {
        assetLifecycleService.restore(id, authentication);
    }

    public void purge(long id, Authentication authentication) {
        assetLifecycleService.purge(id, authentication);
    }
}
