package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogInternalResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 심의 상신·승인·반려·철회와 이력 조회.
 */
@Service
@RequiredArgsConstructor
public class AssetWorkflowService {

    private final AssetMapper assetMapper;
    private final AssetAccessService assetAccessService;
    private final SelfApprovalGuard selfApprovalGuard;

    /**
     * 심의 상신: {@code PENDING} 또는 {@code REJECTED} → {@code SUBMITTED}.
     */
    @Transactional
    public AssetResponse submitWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!AssetSupport.APPROVAL_PENDING.equals(cur) && !AssetSupport.ASSET_APPROVAL_REJECTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "상신할 수 있는 상태가 아닙니다.");
        }
        applyApprovalTransition(id, cur, AssetSupport.ASSET_APPROVAL_SUBMITTED, "SUBMIT", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 심의 승인: {@code SUBMITTED} → {@code APPROVED}.
     */
    @Transactional
    public AssetResponse approveWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!AssetSupport.ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "승인할 수 있는 상태가 아닙니다.");
        }
        // 직무 분리: 상신자 본인은 심의를 승인할 수 없다(기본 ON).
        selfApprovalGuard.assertNotSelfApproval(latestSubmitter(id, existing.uploadedBy()), principal.userId());
        applyApprovalTransition(id, cur, AssetSupport.ASSET_APPROVAL_APPROVED, "APPROVE", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 심의 반려: {@code SUBMITTED} → {@code REJECTED}.
     */
    @Transactional
    public AssetResponse rejectWorkflow(long id, String comment, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!AssetSupport.ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "반려할 수 있는 상태가 아닙니다.");
        }
        String c = comment == null ? "" : comment.trim();
        applyApprovalTransition(
                id, cur, AssetSupport.ASSET_APPROVAL_REJECTED, "REJECT", c.isEmpty() ? null : c, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    /**
     * 상신 취소: {@code SUBMITTED} → {@code PENDING}.
     */
    @Transactional
    public AssetResponse withdrawWorkflow(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        String cur = normalizeStoredApprovalStatus(existing.approvalStatus());
        if (!AssetSupport.ASSET_APPROVAL_SUBMITTED.equals(cur)) {
            throw new BusinessException(ErrorCode.ASSET_WORKFLOW_TRANSITION_INVALID, "상신 취소할 수 있는 상태가 아닙니다.");
        }
        applyApprovalTransition(id, cur, AssetSupport.APPROVAL_PENDING, "WITHDRAW", null, principal.userId());
        AssetResponse out = AssetResponse.from(assetMapper.selectById(id));
        if (out == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "자산을 다시 조회하지 못했습니다.");
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<AssetApprovalLogResponse> listWorkflowLogs(long id, Authentication authentication) {
        UserPrincipal principal = AssetSupport.requirePrincipal(authentication);
        boolean isSuperAdmin = AssetSupport.ROLE_SUPER_ADMIN.equals(principal.role());
        AssetResponse existing = assetAccessService.requireAssetAndAuthorizeUpdate(id, principal, isSuperAdmin);
        if (Boolean.TRUE.equals(existing.deleted())) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "삭제된 자산입니다.");
        }
        List<AssetApprovalLogInternalResponse> rows = assetMapper.selectAssetApprovalLogsByAssetId(id, 100);
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<AssetApprovalLogResponse> out = new ArrayList<>();
        for (AssetApprovalLogInternalResponse r : rows) {
            out.add(
                    new AssetApprovalLogResponse(
                            r.id(),
                            r.action(),
                            r.fromStatus(),
                            r.toStatus(),
                            r.comment(),
                            r.actorUserId(),
                            r.createdAt()));
        }
        return out;
    }

    /** 최근 상신(SUBMIT) 행위자. 이력이 없으면 업로더를 요청자로 본다. */
    private String latestSubmitter(long assetId, String fallbackUserId) {
        List<AssetApprovalLogInternalResponse> rows = assetMapper.selectAssetApprovalLogsByAssetId(assetId, 100);
        if (rows != null) {
            for (AssetApprovalLogInternalResponse row : rows) {
                if (row != null && "SUBMIT".equals(row.action())) {
                    return row.actorUserId();
                }
            }
        }
        return fallbackUserId;
    }

    private void applyApprovalTransition(
            long assetId,
            String fromStatus,
            String toStatus,
            String action,
            String comment,
            String actorUserId) {
        if (actorUserId == null || actorUserId.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효한 사용자 정보가 없습니다.");
        }
        assetMapper.insertAssetApprovalLog(assetId, action, fromStatus, toStatus, comment, actorUserId);
        assetMapper.updateAssetApprovalStatus(assetId, toStatus, actorUserId);
    }

    private static String normalizeStoredApprovalStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return AssetSupport.APPROVAL_PENDING;
        }
        return raw.trim().toUpperCase(Locale.ROOT);
    }
}
