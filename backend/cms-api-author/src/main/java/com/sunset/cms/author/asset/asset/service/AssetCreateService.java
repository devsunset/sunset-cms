package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetCreateRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.mapper.RepositoryMapper;
import com.sunset.cms.author.asset.asset.policy.AssetUploadPolicy;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantContext;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetRenditionRequestedEvent;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 마스터 등록과 생성 시 커스텀 메타데이터 정규화.
 */
@Service
@RequiredArgsConstructor
public class AssetCreateService {

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final AssetTenantResolver assetTenantResolver;
    private final AssetThumbnailService assetThumbnailService;
    private final AssetUpdateService assetUpdateService;
    private final ObjectStorage objectStorage;

    /**
     * 스토리지에 업로드 완료된 오브젝트를 바탕으로 자산 마스터를 등록하고, 필요 시 v1 버전·렌디션 이벤트를 발행합니다.
     */
    @Transactional
    public AssetResponse create(AssetCreateRequest request, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(null, authentication);
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);

        String normalizedMime = validateAndNormalizeMimeForCreate(request);
        long size = resolveFileSizeForCreate(request);
        validateFileSizeAllowedForCreate(normalizedMime, size);

        String sanitizedFileKey = AssetSupport.sanitizeFileKey(request.fileKey());
        String resolvedGroupCode = resolveGroupCodeForCreate(tenant, request.groupCode());
        validateUploadedObjectForCreate(sanitizedFileKey, resolvedGroupCode);
        // 선언값이 아니라 실제 바이트로 크기·형식을 검증하고 실측 크기를 저장한다.
        byte[] actualBytes = objectStorage.getObjectBytes(sanitizedFileKey);
        if (!AssetUploadPolicy.isFileSizeAllowed(normalizedMime, actualBytes.length)
                || !AssetUploadPolicy.matchesMagic(normalizedMime, actualBytes)
                || !AssetUploadPolicy.isExtensionAllowed(normalizedMime, request.originalName())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드된 파일 내용·크기·확장자가 선언한 형식과 일치하지 않습니다.");
        }
        size = actualBytes.length;

        List<String> tags = request.tags() != null ? request.tags() : List.of();
        LocalDate uploadedDateObj = resolveUploadedDateForCreate(request.uploadedDate());

        String title = resolveTitleForCreate(request);
        String description = normalizeBlankDescriptionToNull(request.description());

        String checksum = AssetSupport.normalizeChecksumOrNull(request.checksumSha256());
        Map<String, Object> technical = AssetSupport.copyMapOrEmpty(request.technicalMetadata());
        Map<String, Object> custom = sanitizeAssetCustomMetadataForCreate(normalizedMime, request.customMetadata());
        String creatorTool = normalizeCreatorToolOrNull(request.creatorTool());

        boolean wantUploadWebpDerivative =
                Boolean.TRUE.equals(request.saveWebpDerivative())
                        && AssetUploadPolicy.requiresAsyncRendition(normalizedMime);
        // 동영상은 포스터·재생용 사본·메타데이터 추출이 필수라 옵션과 무관하게 처리한다.
        boolean needsAsyncProcessing =
                wantUploadWebpDerivative || AssetUploadPolicy.isVideoMime(normalizedMime);
        String processingState = needsAsyncProcessing ? AssetSupport.STATE_PROCESSING : AssetSupport.STATE_PROCESSED;

        AssetResponse created =
                insertNewAssetMaster(
                        request,
                        principal,
                        new NewAssetInsertContext(
                                resolvedGroupCode,
                                sanitizedFileKey,
                                title,
                                description,
                                normalizedMime,
                                size,
                                tags,
                                checksum,
                                technical,
                                creatorTool,
                                processingState,
                                custom,
                                uploadedDateObj));

        publishRenditionRequestedIfProcessing(created, processingState);
        insertInitialAssetVersionSnapshot(created, principal);
        ensureThumbnailObjectsAfterCreateIfImage(created, principal, wantUploadWebpDerivative);
        return created;
    }

    private static String validateAndNormalizeMimeForCreate(AssetCreateRequest request) {
        String normalizedMime = AssetUploadPolicy.normalizeMimeOrNull(request.mimeType());
        if (normalizedMime == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "mimeType이 필요합니다.");
        }
        if (!AssetUploadPolicy.isAllowedMime(normalizedMime)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 mimeType 입니다.");
        }
        return normalizedMime;
    }

    /**
     * 등록 대상 fileKey가 업로드 URL 발급 규칙({@code {groupCode}/...})대로 요청 그룹
     * 접두사를 갖고, 실제로 업로드된 객체인지 확인한다. 클라이언트가 임의 fileKey를
     * 보내면 다른 그룹의 객체를 자기 그룹 자산으로 등록하거나 존재하지 않는 객체를
     * 자산으로 만들 수 있어 테넌트 격리가 우회된다.
     */
    private void validateUploadedObjectForCreate(String sanitizedFileKey, String resolvedGroupCode) {
        if (!sanitizedFileKey.startsWith(resolvedGroupCode + "/")) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "업로드된 파일의 그룹이 요청 그룹과 일치하지 않습니다.");
        }
        if (!objectStorage.objectExists(sanitizedFileKey)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "업로드된 파일을 찾을 수 없습니다. 업로드를 먼저 완료하세요.");
        }
    }

    private static long resolveFileSizeForCreate(AssetCreateRequest request) {
        return request.fileSize();
    }

    private static void validateFileSizeAllowedForCreate(String normalizedMime, long size) {
        if (!AssetUploadPolicy.isFileSizeAllowed(normalizedMime, size)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "파일 용량 제한을 초과했거나 fileSize가 올바르지 않습니다.");
        }
    }

    private static String resolveTitleForCreate(AssetCreateRequest request) {
        return request.title() != null && !request.title().isBlank()
                ? request.title().trim()
                : request.originalName();
    }

    private static String normalizeBlankDescriptionToNull(String description) {
        if (description != null && description.isBlank()) {
            return null;
        }
        return description;
    }

    private static String normalizeCreatorToolOrNull(String creatorTool) {
        String t = creatorTool != null ? creatorTool.trim() : null;
        if (t != null && t.isEmpty()) {
            return null;
        }
        return t;
    }

    private record NewAssetInsertContext(
            String resolvedGroupCode,
            String sanitizedFileKey,
            String title,
            String description,
            String normalizedMime,
            long size,
            List<String> tags,
            String checksum,
            Map<String, Object> technical,
            String creatorTool,
            String processingState,
            Map<String, Object> custom,
            LocalDate uploadedDateObj) {}

    private AssetResponse insertNewAssetMaster(
            AssetCreateRequest request, UserPrincipal principal, NewAssetInsertContext ctx) {
        return AssetResponse.from(assetMapper.insertAndReturn(
                new AssetInsertInternalRequest(
                        ctx.resolvedGroupCode(),
                        null,
                        ctx.sanitizedFileKey(),
                        request.originalName(),
                        ctx.title(),
                        ctx.description(),
                        ctx.normalizedMime(),
                        ctx.size(),
                        request.width(),
                        request.height(),
                        ctx.tags(),
                        request.altText(),
                        ctx.checksum(),
                        ctx.technical(),
                        ctx.creatorTool(),
                        AssetSupport.APPROVAL_PENDING,
                        ctx.processingState(),
                        principal.userId(),
                        ctx.custom(),
                        principal.userId(),
                        ctx.uploadedDateObj())));
    }

    private void publishRenditionRequestedIfProcessing(AssetResponse created, String processingState) {
        if (!AssetSupport.STATE_PROCESSING.equals(processingState)) {
            return;
        }
        eventPublisher.publishEvent(
                new AssetRenditionRequestedEvent(
                        created.id(), created.fileKey(), created.mimeType(), AssetSupport.PRESET_PROFILE_V1));
    }

    private void insertInitialAssetVersionSnapshot(AssetResponse created, UserPrincipal principal) {
        assetMapper.insertAssetVersionAndReturn(
                new AssetVersionInsertInternalRequest(
                        created.id(),
                        1,
                        created.fileKey(),
                        created.originalName(),
                        created.title(),
                        created.description(),
                        created.mimeType(),
                        created.fileSize() == null ? 0L : created.fileSize(),
                        created.width(),
                        created.height(),
                        created.tags() == null ? List.of() : created.tags(),
                        AssetSupport.nonNullAltTextForVersionSnapshot(created.altText()),
                        created.checksumSha256(),
                        created.technicalMetadata() == null ? Map.of() : created.technicalMetadata(),
                        created.metadataUpdatedAt(),
                        created.creatorTool(),
                        created.approvalStatus(),
                        created.processingState(),
                        created.customMetadata() == null ? Map.of() : created.customMetadata(),
                        "initial",
                        principal.userId()));
    }

    private void ensureThumbnailObjectsAfterCreateIfImage(
            AssetResponse created, UserPrincipal principal, boolean wantUploadWebpDerivative) {
        if (created.mimeType() == null || !created.mimeType().toLowerCase(Locale.ROOT).startsWith("image/")) {
            return;
        }
        assetThumbnailService.ensureThumbnailObjects(
                created.id(),
                created.fileKey(),
                created.fileKey(),
                created.mimeType(),
                principal.userId(),
                created.processingState(),
                wantUploadWebpDerivative);
    }

    private String resolveGroupCodeForCreate(AssetTenantContext tenant, String requestGroupCode) {
        if (tenant == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "테넌트 정보를 확인할 수 없습니다.");
        }

        if (!tenant.superAdmin()) {
            if (tenant.groupCodeFilter() == null || tenant.groupCodeFilter().isBlank()) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
            }
            return tenant.groupCodeFilter();
        }

        String g = requestGroupCode == null ? null : requestGroupCode.trim();
        if (g == null || g.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "groupCode는 필수입니다.");
        }

        String enabled = repositoryMapper.selectEnabledRepositoryByCode(g);
        if (enabled == null || enabled.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 groupCode입니다.");
        }
        return enabled;
    }

    private static LocalDate resolveUploadedDateForCreate(String requestUploadedDate) {
        String s = requestUploadedDate == null ? null : requestUploadedDate.trim();
        if (s != null && !s.isEmpty()) {
            try {
                return LocalDate.parse(s);
            } catch (DateTimeParseException e) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadedDate는 YYYY-MM-DD 형식이어야 합니다.");
            }
        }
        return LocalDate.now();
    }

    /**
     * 생성 요청의 {@code custom_metadata}에서 허용 키만 정규화해 반환한다.
     */
    private Map<String, Object> sanitizeAssetCustomMetadataForCreate(String normalizedMime, Map<String, Object> raw) {
        Map<String, Object> out = new HashMap<>();
        if (raw == null || raw.isEmpty()) {
            return out;
        }
        putSanitizedUploadFolderPath(raw, out);
        String mobileKey = putSanitizedMobileSourceKey(raw, out);
        putSanitizedMobileSourceOriginalName(raw, out, mobileKey);

        // 스키마 기반 키(커스텀 메타데이터) 저장 허용: 스키마에 없는 키/readonly/type/required는 검증 단계에서 거부된다.
        Map<String, Object> schemaIncoming = new HashMap<>();
        for (Map.Entry<String, Object> e : raw.entrySet()) {
            String k = e.getKey();
            if (k == null || k.isBlank()) {
                continue;
            }
            boolean isReservedKey = AssetSupport.CUSTOM_UPLOAD_FOLDER_PATH.equals(k)
                    || AssetSupport.CUSTOM_MOBILE_SOURCE_KEY.equals(k)
                    || AssetSupport.CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME.equals(k);
            if (!isReservedKey) {
                schemaIncoming.put(k, e.getValue());
            }
        }
        if (!schemaIncoming.isEmpty()) {
            assetUpdateService.validateCustomMetadataUpdateAgainstSchema(normalizedMime, Map.of(), schemaIncoming);
            out.putAll(schemaIncoming);
        } else {
            // required 필드가 있는 스키마는 빈 incoming이라도 생성 시점에 누락되면 실패해야 한다.
            assetUpdateService.validateCustomMetadataUpdateAgainstSchema(normalizedMime, Map.of(), Map.of());
        }
        return out;
    }

    private static void putSanitizedUploadFolderPath(Map<String, Object> raw, Map<String, Object> out) {
        Object folderRaw = raw.get(AssetSupport.CUSTOM_UPLOAD_FOLDER_PATH);
        if (folderRaw == null) {
            return;
        }
        String path = normalizeUploadFolderPath(String.valueOf(folderRaw));
        if (path != null && !path.isEmpty()) {
            out.put(AssetSupport.CUSTOM_UPLOAD_FOLDER_PATH, path);
        }
    }

    private static String putSanitizedMobileSourceKey(Map<String, Object> raw, Map<String, Object> out) {
        Object mobileRaw = raw.get(AssetSupport.CUSTOM_MOBILE_SOURCE_KEY);
        if (mobileRaw == null) {
            return null;
        }
        String key = String.valueOf(mobileRaw).trim();
        if (key.isEmpty()) {
            return null;
        }
        String sanitizedKey = AssetSupport.sanitizeFileKey(key);
        out.put(AssetSupport.CUSTOM_MOBILE_SOURCE_KEY, sanitizedKey);
        return sanitizedKey;
    }

    private static void putSanitizedMobileSourceOriginalName(Map<String, Object> raw, Map<String, Object> out, String mobileKey) {
        if (mobileKey == null) {
            return;
        }
        Object originalNameRaw = raw.get(AssetSupport.CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME);
        if (originalNameRaw == null) {
            return;
        }
        String originalName = String.valueOf(originalNameRaw).trim();
        if (originalName.isEmpty()) {
            return;
        }
        if (originalName.length() > AssetSupport.MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH) {
            originalName = originalName.substring(0, AssetSupport.MAX_MOBILE_SOURCE_ORIGINAL_NAME_LENGTH);
        }
        out.put(AssetSupport.CUSTOM_MOBILE_SOURCE_ORIGINAL_NAME, originalName);
    }

    private static String normalizeUploadFolderPath(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.replace('\\', '/').trim();
        if (s.isEmpty()) {
            return null;
        }
        while (s.startsWith("/")) {
            s = s.substring(1);
        }
        String[] parts = s.split("/");
        List<String> safe = new ArrayList<>();
        for (String p : parts) {
            if (p.isEmpty() || ".".equals(p)) {
                continue;
            }
            if ("..".equals(p)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath에 ..를 사용할 수 없습니다.");
            }
            if (p.length() > AssetSupport.MAX_UPLOAD_FOLDER_SEGMENT_LENGTH) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath 세그먼트가 너무 깁니다.");
            }
            safe.add(p);
        }
        if (safe.size() > AssetSupport.MAX_UPLOAD_FOLDER_PATH_SEGMENTS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath 깊이가 너무 깊습니다.");
        }
        String joined = String.join("/", safe);
        if (joined.length() > AssetSupport.MAX_UPLOAD_FOLDER_PATH_CHARS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadFolderPath가 너무 깁니다.");
        }
        return joined;
    }
}
