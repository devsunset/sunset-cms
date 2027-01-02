package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetBinaryUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetFromVersionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionCompleteRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionItemResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionUploadUrlResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionInternalResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.policy.AssetUploadPolicy;
import com.sunset.cms.author.asset.asset.service.support.storage.AuthorStorageUrlIssuer;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import jakarta.servlet.http.HttpServletRequest;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetRenditionRequestedEvent;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 버전 이력 조회·업로드·현재 버전 전환.
 */
@Service
@RequiredArgsConstructor
public class AssetVersionService {

    private final AssetMapper assetMapper;
    private final AuthorStorageUrlIssuer storageUrlIssuer;
    private final ApplicationEventPublisher eventPublisher;
    private final AssetThumbnailService assetThumbnailService;
    private final AssetAccessService assetAccessService;
    private final ObjectStorage objectStorage;

    /** 자산의 버전 이력 요약 목록. */
    @Transactional(readOnly = true)
    public List<AssetVersionItemResponse> findAssetVersions(long assetId, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return assetMapper.selectAssetVersions(assetId).stream()
                .map(v -> new AssetVersionItemResponse(
                        v.versionNo() == null ? 0 : v.versionNo(),
                        v.originalName(),
                        v.mimeType(),
                        v.fileSize() == null ? 0L : v.fileSize(),
                        v.checksumSha256(),
                        v.comment(),
                        v.createdAt(),
                        v.createdBy()
                ))
                .toList();
    }

    /** 특정 버전 번호의 스냅샷 상세. */
    @Transactional(readOnly = true)
    public AssetVersionDetailResponse findAssetVersionDetail(long assetId, int versionNo, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        AssetVersionInternalResponse v = assetMapper.selectAssetVersionByNo(assetId, versionNo);
        if (v == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "버전을 찾을 수 없습니다.");
        }
        return toVersionDetail(v);
    }

    /**
     * 다음 버전 번호를 예약하고, 해당 경로로 PUT 할 수 있는 업로드 URL·fileKey 등을 반환합니다.
     */
    @Transactional(readOnly = true)
    public AssetVersionUploadUrlResponse createVersionUploadUrl(
            long assetId,
            String filename,
            String contentType,
            String comment,
            long fileSize,
            Authentication authentication,
            HttpServletRequest httpRequest
    ) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null || Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int max = maxObj == null ? 0 : maxObj;
        int next = Math.max(1, max + 1);

        String root = AssetSupport.assetRootKey(existing.fileKey());
        String stableName = requireStableOriginalName(existing);
        String key = AssetSupport.sanitizeFileKey(root + "/v" + next + "/" + stableName);
        String ct = AssetUploadPolicy.normalizeMimeOrNull(contentType);
        if (!AssetUploadPolicy.isUploadAllowed(ct, stableName, fileSize)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "허용되지 않는 파일 형식·확장자·크기입니다.");
        }
        String url = storageUrlIssuer.buildClientUploadUrl(key, ct, fileSize, httpRequest);

        return new AssetVersionUploadUrlResponse(url, key, next, comment, filename);
    }

    /**
     * 버전 완료 대상 fileKey가 이 자산의 루트({@link #createVersionUploadUrl} 발급 규칙)
     * 하위이고 실제로 업로드된 객체인지 확인한다. 임의 fileKey를 허용하면 다른 자산·
     * 그룹의 객체를 이 자산의 새 버전으로 바꿔치기할 수 있다.
     */
    private void validateUploadedVersionObject(AssetResponse existing, String safeKey) {
        String root = AssetSupport.assetRootKey(existing.fileKey());
        if (root == null || root.isBlank() || !safeKey.startsWith(root + "/")) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "버전 파일 경로가 자산 경로와 일치하지 않습니다.");
        }
        if (!objectStorage.objectExists(safeKey)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드된 파일을 찾을 수 없습니다. 업로드를 먼저 완료하세요.");
        }
    }

    private static String requireStableOriginalName(AssetResponse existing) {
        String name = existing.originalName();
        if (name == null || name.isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 파일명이 비어 있습니다.");
        }
        String safeName = name.trim().replace("..", "").replace("/", "").replace("\\", "");
        if (safeName.isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "원본 파일명이 올바르지 않습니다.");
        }
        return safeName;
    }

    /**
     * 버전 파일 업로드 완료 후 버전 행을 확정하고, 선택 시 현재 마스터를 갱신·렌디션을 요청합니다.
     */
    @Transactional
    public AssetVersionDetailResponse completeVersionUpload(
            long assetId,
            AssetVersionCompleteRequest request,
            Authentication authentication
    ) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(assetId, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int expectedNext = (maxObj == null ? 0 : maxObj) + 1;
        int versionNo = request.versionNo();
        if (versionNo != expectedNext) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "versionNo가 올바르지 않습니다. expected=" + expectedNext);
        }

        String safeKey = AssetSupport.sanitizeFileKey(request.fileKey());
        boolean makeCurrent = request.makeCurrent() == null || Boolean.TRUE.equals(request.makeCurrent());

        String normalizedVersionMime = AssetUploadPolicy.normalizeMimeOrNull(request.mimeType());
        if (normalizedVersionMime == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 필요합니다.");
        }
        // 생성 경로와 동일하게 업로드 정책(MIME 허용 목록·크기 상한)을 강제한다.
        if (!AssetUploadPolicy.isAllowedMime(normalizedVersionMime)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 mimeType 입니다.");
        }
        if (!AssetUploadPolicy.isFileSizeAllowed(normalizedVersionMime, request.fileSize())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "파일 용량 제한을 초과했거나 fileSize가 올바르지 않습니다.");
        }
        validateUploadedVersionObject(existing, safeKey);
        byte[] actualVersionBytes = objectStorage.getObjectBytes(safeKey);
        if (!AssetUploadPolicy.isFileSizeAllowed(normalizedVersionMime, actualVersionBytes.length)
                || !AssetUploadPolicy.matchesMagic(normalizedVersionMime, actualVersionBytes)
                || !AssetUploadPolicy.isExtensionAllowed(normalizedVersionMime, request.originalName())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드된 파일 내용·크기·확장자가 선언한 형식과 일치하지 않습니다.");
        }
        long actualVersionSize = actualVersionBytes.length;
        boolean wantUploadWebpDerivative =
                Boolean.TRUE.equals(request.saveWebpDerivative())
                        && AssetUploadPolicy.requiresAsyncRendition(normalizedVersionMime);
        boolean needsAsyncProcessing =
                wantUploadWebpDerivative || AssetUploadPolicy.isVideoMime(normalizedVersionMime);
        String processingState = needsAsyncProcessing ? AssetSupport.STATE_PROCESSING : AssetSupport.STATE_PROCESSED;

        java.time.LocalDateTime now = java.time.LocalDateTime.now(ZoneOffset.UTC);
        AssetVersionInternalResponse inserted = assetMapper.insertAssetVersionAndReturn(new AssetVersionInsertInternalRequest(
                assetId,
                versionNo,
                safeKey,
                request.originalName(),
                request.originalName(),
                existing.description(),
                normalizedVersionMime,
                actualVersionSize,
                request.width(),
                request.height(),
                existing.tags() == null ? List.of() : existing.tags(),
                AssetSupport.nonNullAltTextForVersionSnapshot(existing.altText()),
                AssetSupport.normalizeChecksumOrNull(request.checksumSha256()),
                Map.of(),
                now,
                existing.creatorTool(),
                existing.approvalStatus(),
                processingState,
                existing.customMetadata() == null ? Map.of() : existing.customMetadata(),
                request.comment(),
                principal.userId()
        ));

        if (makeCurrent) {
            // 스펙: 버전 폴더(/vN/) 자체가 원본 위치이며, 마스터는 “현재 버전 fileKey”로 갱신한다.
            assetThumbnailService.ensureThumbnailObjects(assetId, safeKey, safeKey, normalizedVersionMime, principal.userId(), processingState, wantUploadWebpDerivative);

            AssetResponse updated = AssetResponse.from(assetMapper.updateBinaryAndReturn(
                    new AssetBinaryUpdateInternalRequest(
                            assetId,
                            safeKey,
                            existing.originalName(),
                            normalizedVersionMime,
                            actualVersionSize,
                            request.width(),
                            request.height(),
                            inserted.checksumSha256(),
                            processingState,
                            principal.userId()
                    )
            ));
            if (updated == null) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산 버전 전환에 실패했습니다.");
            }
            assetMapper.updateCurrentVersionNo(assetId, versionNo, principal.userId());
            // 새 버전 업로드는 재심의 대상: 기존 APPROVED를 유지하지 않고 PENDING으로 리셋한다.
            assetMapper.updateAssetApprovalStatus(assetId, AssetSupport.APPROVAL_PENDING, principal.userId());
            if (AssetSupport.STATE_PROCESSING.equals(processingState)) {
                eventPublisher.publishEvent(new AssetRenditionRequestedEvent(
                        updated.id(),
                        updated.fileKey(),
                        updated.mimeType(),
                        AssetSupport.PRESET_PROFILE_V1
                ));
            }
        }
        return toVersionDetail(inserted);
    }

    /**
     * 과거 버전 스냅샷을 복사해 새 버전 행을 만들고, 마스터를 해당 내용으로 맞춥니다.
     */
    @Transactional
    public AssetVersionDetailResponse makeVersionCurrent(
            long assetId,
            int versionNo,
            String comment,
            Authentication authentication
    ) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(assetId, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        AssetVersionInternalResponse target = assetMapper.selectAssetVersionByNo(assetId, versionNo);
        if (target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "버전을 찾을 수 없습니다.");
        }

        Integer maxObj = assetMapper.selectMaxAssetVersionNo(assetId);
        int max = maxObj == null ? 0 : maxObj;
        int next = Math.max(1, max + 1);
        String c = (comment == null || comment.isBlank()) ? ("rollback to v" + versionNo) : comment.trim();

        AssetVersionInternalResponse inserted = assetMapper.insertAssetVersionAndReturn(new AssetVersionInsertInternalRequest(
                assetId,
                next,
                target.fileKey(),
                target.originalName(),
                target.title(),
                target.description(),
                target.mimeType(),
                target.fileSize(),
                target.width(),
                target.height(),
                target.tags() == null ? List.of() : target.tags(),
                AssetSupport.nonNullAltTextForVersionSnapshot(target.altText()),
                target.checksumSha256(),
                target.technicalMetadata() == null ? Map.of() : target.technicalMetadata(),
                target.metadataUpdatedAt(),
                target.creatorTool(),
                target.approvalStatus(),
                target.processingState(),
                target.customMetadata() == null ? Map.of() : target.customMetadata(),
                c,
                principal.userId()
        ));

        // 스펙: 선택한 버전의 fileKey를 그대로 현재 마스터로 사용한다(복사 없음).
        String targetKey = AssetSupport.sanitizeFileKey(target.fileKey());
        assetThumbnailService.ensureThumbnailObjects(assetId, targetKey, targetKey, target.mimeType(), principal.userId(), target.processingState(), false);

        AssetResponse updated = AssetResponse.from(assetMapper.updateFromVersionAndReturn(
                new AssetFromVersionUpdateInternalRequest(
                        assetId,
                        targetKey,
                        existing.originalName(),
                        target.title(),
                        target.description(),
                        target.mimeType(),
                        target.fileSize(),
                        target.width(),
                        target.height(),
                        target.tags() == null ? List.of() : target.tags(),
                        AssetSupport.nonNullAltTextForVersionSnapshot(target.altText()),
                        target.checksumSha256(),
                        target.technicalMetadata() == null ? Map.of() : target.technicalMetadata(),
                        target.creatorTool(),
                        target.approvalStatus(),
                        target.processingState(),
                        target.customMetadata() == null ? Map.of() : target.customMetadata(),
                        principal.userId()
                )
        ));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산 버전 전환에 실패했습니다.");
        }
        assetMapper.updateCurrentVersionNo(assetId, next, principal.userId());
        assetMapper.updateAssetApprovalStatus(assetId, AssetSupport.APPROVAL_PENDING, principal.userId());
        return toVersionDetail(inserted);
    }

    private static AssetVersionDetailResponse toVersionDetail(AssetVersionInternalResponse v) {
        return new AssetVersionDetailResponse(
                v.versionNo() == null ? 0 : v.versionNo(),
                v.fileKey(),
                v.originalName(),
                v.title(),
                v.description(),
                v.mimeType(),
                v.fileSize() == null ? 0L : v.fileSize(),
                v.width(),
                v.height(),
                v.tags() == null ? List.of() : v.tags(),
                v.altText(),
                v.checksumSha256(),
                v.technicalMetadata() == null ? Map.of() : v.technicalMetadata(),
                v.metadataUpdatedAt(),
                v.creatorTool(),
                v.approvalStatus(),
                v.processingState(),
                v.customMetadata() == null ? Map.of() : v.customMetadata(),
                v.comment(),
                v.createdAt(),
                v.createdBy()
        );
    }
}
