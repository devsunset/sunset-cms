package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.mapper.RepositoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 휴지통 이동·복원·영구삭제.
 */
@Service
@RequiredArgsConstructor
public class AssetLifecycleService {

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;
    private final ObjectStorage objectStorage;
    private final AssetAccessService assetAccessService;

    /** 휴지통으로 이동(소프트 삭제). */
    @Transactional
    public void delete(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }

        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        if (Boolean.TRUE.equals(existing.deleted())) {
            return;
        }
        // 물리삭제 대신 휴지통(소프트삭제)로 이동한다.
        assetMapper.softDeleteById(id, principal.userId());
    }

    /** 휴지통 자산을 복구합니다. */
    @Transactional
    public void restore(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!Boolean.TRUE.equals(existing.deleted())) {
            return;
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        assetMapper.restoreById(id, principal.userId());
    }

    /** 휴지통에서 영구 삭제하고 스토리지 객체 prefix 를 제거합니다. */
    @Transactional
    public void purge(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());

        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "삭제된 자산만 영구삭제할 수 있습니다.");
        }
        if (!isSuperAdmin && !assetAccessService.userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }

        assetMapper.deleteById(id);
        String purgePrefix = directoryPrefixForAssetPurge(existing.fileKey());
        objectStorage.deleteByPrefix(purgePrefix);
    }

    /**
     * 자산 원본 파일이 위치한 디렉터리 prefix(슬래시 포함). 동일 폴더의 파생({base}.webp, 레거시 original.webp 등)까지 일괄 삭제한다.
     */
    private static String directoryPrefixForAssetPurge(String fileKey) {
        // 신규 규칙: {groupCode}/{storageUuid}/vN/... 이므로 purge 시 {groupCode}/{storageUuid}/ 전체를 지운다.
        String k = AssetSupport.sanitizeFileKey(fileKey);
        String uuid = AssetSupport.storageUuidRootKey(k);
        int idx = k.indexOf("/" + uuid + "/");
        if (idx < 0) {
            // 레거시(혹은 예외 케이스): uuid만으로 prefix를 구성(최소한 전체 UUID 폴더 삭제)
            return uuid + "/";
        }
        return k.substring(0, idx + uuid.length() + 2); // include trailing '/'
    }

}
