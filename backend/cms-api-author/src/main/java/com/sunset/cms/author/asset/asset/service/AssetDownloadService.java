package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionDetailResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetStorageUuidInternalResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.service.support.storage.AuthorStorageUrlIssuer;
import com.sunset.cms.common.asset.AssetResourceKeyResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetRenditionKeyResolver;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 원본·버전·렌디션 접근 URL 발급.
 */
@Service
@RequiredArgsConstructor
public class AssetDownloadService {

    private final AssetMapper assetMapper;
    private final ObjectStorage objectStorage;
    private final AuthorStorageUrlIssuer storageUrlIssuer;
    private final AssetLookupService assetLookupService;
    private final AssetVersionService assetVersionService;
    private final AssetAccessService assetAccessService;

    /**
     * 원본 오브젝트 접근 URL (302 Location용). S3는 presigned GET, 로컬은 Author 서명 GET URL.
     */
    @Transactional(readOnly = true)
    public String buildPresignedOriginalUrl(long id, Authentication authentication, HttpServletRequest httpRequest) {
        AssetResponse asset = assetLookupService.findById(id, authentication);
        String key = AssetSupport.sanitizeFileKey(asset.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(key, httpRequest);
    }

    /**
     * storageUuid(32hex) + resourcePath(file name)로 자산 리소스 접근 URL(302 Location용)을 만든다.
     * <p>Author 전용 고정 URL(`/asset/admin/{storageUuid}/{resource}`)에서 사용한다.</p>
     */
    @Transactional(readOnly = true)
    public String buildPresignedUrlByStorageUuid(
            String storageUuid,
            String resourcePath,
            Authentication authentication,
            HttpServletRequest httpRequest
    ) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());

        String u = (storageUuid == null ? "" : storageUuid.trim()).toLowerCase(Locale.ROOT);
        if (!u.matches("^[a-f0-9]{32}$")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "storageUuid 형식이 올바르지 않습니다.");
        }
        String r = sanitizeResourceFilename(resourcePath);

        AssetStorageUuidInternalResponse row = assetMapper.selectByStorageUuid(u);
        if (row == null || Boolean.TRUE.equals(row.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), row.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        String baseKey = AssetSupport.sanitizeFileKey(row.fileKey());
        List<String> candidates = AssetResourceKeyResolver.resolveCandidateObjectKeys(baseKey, r, row.originalName());
        String resolvedKey = null;
        for (String cand : candidates) {
            String safe = AssetSupport.sanitizeFileKey(cand);
            if (objectStorage.objectExists(safe)) {
                resolvedKey = safe;
                break;
            }
        }
        if (resolvedKey == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "요청한 리소스를 찾을 수 없습니다.");
        }
        return storageUrlIssuer.buildClientDownloadUrl(resolvedKey, httpRequest);
    }

    private static String sanitizeResourceFilename(String resourcePath) {
        String r = resourcePath == null ? "" : resourcePath.trim();
        if (r.isEmpty() || r.length() > 255) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath가 올바르지 않습니다.");
        }
        String t = r.replace("..", "").replace("\\", "");
        if (t.contains("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath는 파일명만 허용합니다.");
        }
        // 업로드 원본 파일명(한글/공백 포함)과 동일한 범위를 허용하되, 경로 분리 문자는 차단한다.
        if (!t.matches("^[\\p{L}\\p{N}._\\- ()\\[\\]]+$")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "resourcePath 형식이 올바르지 않습니다.");
        }
        return t;
    }

    /**
     * 특정 버전 스냅샷의 원본 오브젝트 접근 URL (302 Location용). {@link #findAssetVersionDetail}과 동일한 권한·검증을 거친다.
     */
    @Transactional(readOnly = true)
    public String buildPresignedVersionOriginalUrl(
            long assetId, int versionNo, Authentication authentication, HttpServletRequest httpRequest) {
        AssetVersionDetailResponse detail = assetVersionService.findAssetVersionDetail(assetId, versionNo, authentication);
        String key = AssetSupport.sanitizeFileKey(detail.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(key, httpRequest);
    }

    /**
     * 렌디션 접근 URL. {@code technical_metadata.renditions}에 일치 항목이 없으면 원본으로 폴백한다.
     *
     * @param variant 예: {@code 640.webp}
     */
    @Transactional(readOnly = true)
    public String buildPresignedRenditionUrl(long id, String variant, Authentication authentication, HttpServletRequest httpRequest) {
        AssetResponse asset = assetLookupService.findById(id, authentication);
        String renditionKey = findDerivativeObjectKeyByLastSegment(asset.technicalMetadata(), variant);
        if (renditionKey == null || renditionKey.isBlank()) {
            AssetRenditionKeyResolver.RequestedRendition parsed = AssetRenditionKeyResolver.parseRequestedRendition(variant);
            if (parsed instanceof AssetRenditionKeyResolver.RequestedProfileRendition(String profile, String format)
                    && "mobile".equals(profile)
                    && "webp".equals(format)) {
                renditionKey = AssetRenditionKeyResolver.resolveCustomMobileSourceKey(asset.customMetadata());
            }
            if (renditionKey == null || renditionKey.isBlank()) {
                renditionKey = AssetRenditionKeyResolver.resolveRenditionObjectKey(asset.technicalMetadata(), parsed);
            }
        }
        if (renditionKey != null && !renditionKey.isBlank()) {
            return storageUrlIssuer.buildClientDownloadUrl(AssetSupport.sanitizeFileKey(renditionKey), httpRequest);
        }
        String originalKey = AssetSupport.sanitizeFileKey(asset.fileKey());
        return storageUrlIssuer.buildClientDownloadUrl(originalKey, httpRequest);
    }

    private static String findDerivativeObjectKeyByLastSegment(Map<String, Object> technical, String variant) {
        if (technical == null || technical.isEmpty() || variant == null || variant.isBlank()) {
            return null;
        }
        String v = variant.trim();
        Object d = technical.get(AssetSupport.TECH_DERIVATIVES);
        if (!(d instanceof List<?> list)) {
            return null;
        }
        for (Object o : list) {
            if (o instanceof Map<?, ?> m) {
                String key = derivativeStorageKeyOrNull(m);
                if (key != null && v.equals(AssetSupport.lastPathSegment(key))) {
                    return key;
                }
            }
        }
        return null;
    }

    private static String derivativeStorageKeyOrNull(Map<?, ?> m) {
        Object keyObj = m.get("key");
        return (keyObj instanceof String key && !key.isBlank()) ? key : null;
    }

}
