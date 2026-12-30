package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantContext;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;

/**
 * 자산 단건 상세 조회와 테넌트 격리 검사.
 */
@Service
@RequiredArgsConstructor
public class AssetLookupService {

    private final AssetMapper assetMapper;
    private final AssetTenantResolver assetTenantResolver;

    /** 단일 자산 상세. 삭제된 자산이거나 테넌트가 다르면 거부합니다. */
    public AssetResponse findById(long id, Authentication authentication) {
        return findById(id, (String) null, authentication);
    }

    /** 단일 자산 상세. {@code groupCodeParam}이 있으면 해당 그룹 범위로 제한합니다. */
    @Transactional(readOnly = true)
    public AssetResponse findById(long id, String groupCodeParam, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(groupCodeParam, authentication);
        AssetResponse asset = AssetResponse.from(assetMapper.selectById(id));
        if (asset == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (Boolean.TRUE.equals(asset.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        if (!tenant.superAdmin()
                && (asset.groupCode() == null
                || tenant.groupCodeFilter() == null
                || tenant.groupCodeFilter().isBlank()
                || !asset.groupCode().equals(tenant.groupCodeFilter()))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        return asset;
    }


}
