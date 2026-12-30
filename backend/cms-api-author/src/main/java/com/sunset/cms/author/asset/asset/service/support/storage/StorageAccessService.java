package com.sunset.cms.author.asset.asset.service.support.storage;

import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.mapper.RepositoryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 스토리지 업로드·다운로드 권한 판별에 필요한 저장소 그룹 조회를 담당한다.
 *
 * 컨트롤러가 매퍼를 직접 주입하지 않도록 조회 경계를 서비스로 고정한다.
 */
@Service
@RequiredArgsConstructor
public class StorageAccessService {

    private final RepositoryMapper repositoryMapper;
    private final AssetMapper assetMapper;

    @Transactional(readOnly = true)
    public boolean hasEnabledMembership(String userId, String groupCode) {
        return repositoryMapper.existsEnabledMembershipForUserAndRepository(userId, groupCode);
    }

    @Transactional(readOnly = true)
    public String findEnabledRepositoryCode(String groupCode) {
        return repositoryMapper.selectEnabledRepositoryByCode(groupCode);
    }

    @Transactional(readOnly = true)
    public String findRepositoryCodeByUserId(String userId) {
        return repositoryMapper.selectRepositoryByUserId(userId);
    }

    @Transactional(readOnly = true)
    public String findFirstEnabledRepositoryCode() {
        return repositoryMapper.selectFirstEnabledRepositoryCode();
    }

    @Transactional(readOnly = true)
    public String findGroupCodeByFileKey(String fileKey) {
        return assetMapper.selectGroupCodeByAnyFileKey(fileKey);
    }
}
