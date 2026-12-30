package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.mapper.RepositoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;

/**
 * 자산 단건 접근 권한 검사(소유 그룹·관리자 여부).
 */
@Service
@RequiredArgsConstructor
public class AssetAccessService {

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;

    public AssetResponse requireAssetAndAuthorizeUpdate(long id, UserPrincipal principal, boolean isSuperAdmin) {
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (!isSuperAdmin && !userMayAccessAssetGroup(principal.userId(), existing.groupCode())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return existing;
    }

    public boolean userMayAccessAssetGroup(String userId, String assetGroupCode) {
        if (userId == null || userId.isBlank() || assetGroupCode == null || assetGroupCode.isBlank()) {
            return false;
        }
        return repositoryMapper.existsEnabledMembershipForUserAndRepository(userId, assetGroupCode);
    }
}
