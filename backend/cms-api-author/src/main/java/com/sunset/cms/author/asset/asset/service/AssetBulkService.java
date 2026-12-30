package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetBulkFailureResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetBulkResultResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 일괄 삭제·복원·영구삭제·태그 처리. 건별 실패를 모아 반환한다.
 */
@Service
@RequiredArgsConstructor
public class AssetBulkService {

    private final AssetMapper assetMapper;
    private final AssetLifecycleService assetLifecycleService;
    private final AssetAccessService assetAccessService;

    /** 선택 ID 를 휴지통으로 이동(소프트 삭제). 실패 건은 {@link AssetBulkResultResponse#failed()}에 담깁니다. */
    public AssetBulkResultResponse bulkDelete(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = AssetSupport.normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                assetLifecycleService.delete(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), AssetSupport.ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 휴지통 자산을 복구합니다. */
    public AssetBulkResultResponse bulkRestore(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = AssetSupport.normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                assetLifecycleService.restore(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), AssetSupport.ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 휴지통에서 영구 삭제(DB 및 스토리지 prefix). */
    public AssetBulkResultResponse bulkPurge(List<Long> ids, Authentication authentication) {
        List<Long> targetIds = AssetSupport.normalizeBulkIds(ids);
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                assetLifecycleService.purge(id, authentication);
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), AssetSupport.ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 태그를 병합(추가)합니다. */
    public AssetBulkResultResponse bulkAddTags(List<Long> ids, List<String> tags, Authentication authentication) {
        List<Long> targetIds = AssetSupport.normalizeBulkIds(ids);
        List<String> normalizedTags = AssetSupport.normalizeBulkTags(tags);
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
                Set<String> merged = new LinkedHashSet<>(existing.tags() == null ? List.of() : existing.tags());
                merged.addAll(normalizedTags);
                assetMapper.updateTagsById(id, List.copyOf(merged), principal.userId());
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), AssetSupport.ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }

    /** 태그를 제거합니다. */
    public AssetBulkResultResponse bulkRemoveTags(List<Long> ids, List<String> tags, Authentication authentication) {
        List<Long> targetIds = AssetSupport.normalizeBulkIds(ids);
        List<String> normalizedTags = AssetSupport.normalizeBulkTags(tags);
        Set<String> removeSet = new LinkedHashSet<>(normalizedTags);
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        List<Long> succeeded = new ArrayList<>();
        List<AssetBulkFailureResponse> failed = new ArrayList<>();
        for (Long id : targetIds) {
            try {
                AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
                Set<String> next = new LinkedHashSet<>(existing.tags() == null ? List.of() : existing.tags());
                next.removeAll(removeSet);
                assetMapper.updateTagsById(id, List.copyOf(next), principal.userId());
                succeeded.add(id);
            } catch (BusinessException e) {
                failed.add(new AssetBulkFailureResponse(id, e.getErrorCode().getCode(), e.getMessage()));
            } catch (RuntimeException e) {
                failed.add(new AssetBulkFailureResponse(id, ErrorCode.INTERNAL_ERROR.getCode(), AssetSupport.ERROR_INTERNAL_PROCESSING_FAILED));
            }
        }
        return new AssetBulkResultResponse(targetIds.size(), succeeded, failed);
    }
}
