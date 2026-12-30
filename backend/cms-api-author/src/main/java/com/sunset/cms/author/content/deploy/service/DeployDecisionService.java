package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.deploy.dto.response.DeployActorApproverInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStageApproverStatsInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.content.deploy.service.support.DeploySupport;

/**
 * 발행 요청 결재 결정(승인·반려) 전용 서비스이다.
 *
 * <p>현재 단계 결재자만 결정할 수 있고, 자기 승인 방지(기본 ON)에서는
 * 요청자 본인이 승인할 수 없다. 단계 규칙(ANY/ALL) 충족 시 다음 단계로
 * 넘기거나 최종 승인 처리하고, 반려 시 즉시 종료한다.</p>
 */
@Service
@RequiredArgsConstructor
public class DeployDecisionService {

    private final DeployMapper deployMapper;
    private final DeployNotificationService deployNotificationService;
    private final SelfApprovalGuard selfApprovalGuard;

    @Transactional
    public void approveDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 의견을 입력해 주세요.");
        }
        DeployStatusInternalResponse locked = deployMapper.selectStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        String st = DeploySupport.normalizeEnum(locked.status());
        if (!(DeploySupport.STATUS_SUBMITTED.equals(st) || DeploySupport.STATUS_IN_REVIEW.equals(st))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재할 수 없는 상태입니다.");
        }
        // 직무 분리: 요청자가 결재선에 포함돼 있어도 본인 요청은 승인할 수 없다(기본 ON).
        selfApprovalGuard.assertNotSelfApproval(locked.requestedBy(), actorUserId);
        DeployActorApproverInternalResponse actor = deployMapper.selectCurrentStageActorApprover(deployRequestId, actorUserId);
        if (actor == null) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "현재 단계 결재자만 승인할 수 있습니다.");
        }
        int updated = deployMapper.updateApproverDecision(
                actor.approverRowId(), "APPROVE", comment.trim());
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 처리된 결재이거나 승인할 수 없습니다.");
        }
        DeployStageApproverStatsInternalResponse stats = deployMapper.selectStageApproverStats(actor.stageId());
        if (stats == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 통계를 계산하지 못했습니다.");
        }
        String rule = DeploySupport.normalizeEnum(actor.rule());
        boolean stageDone = isStageApprovedComplete(rule, stats);
        if (!stageDone) {
            deployMapper.updateStageCountsAndStatus(
                    actor.stageId(), stats.approveCnt(), stats.rejectCnt(), DeploySupport.STATUS_PENDING);
            if (DeploySupport.STATUS_SUBMITTED.equals(st)) {
                deployMapper.updateDeployRequestAfterDecision(deployRequestId, DeploySupport.STATUS_IN_REVIEW, null);
            }
            return;
        }
        deployMapper.updateStageCountsAndStatus(
                actor.stageId(), stats.approveCnt(), stats.rejectCnt(), DeploySupport.STATUS_APPROVED);
        Integer maxStage = deployMapper.selectMaxStageNo(deployRequestId);
        int current = locked.currentStageNo();
        if (maxStage == null || current >= maxStage) {
            deployMapper.updateDeployRequestAfterDecision(deployRequestId, DeploySupport.STATUS_APPROVED, null);
            deployNotificationService.sendDeployFullyApprovedNotification(actorUserId, actorUsername, deployRequestId, locked.requestedBy());
            return;
        }
        int nextStage = current + 1;
        deployMapper.updateDeployRequestAfterDecision(deployRequestId, DeploySupport.STATUS_IN_REVIEW, nextStage);
        deployNotificationService.sendDeployNextStageNotification(actorUserId, actorUsername, deployRequestId, nextStage);
    }

    @Transactional
    public void rejectDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 의견을 입력해 주세요.");
        }
        DeployStatusInternalResponse locked = deployMapper.selectStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        String st = DeploySupport.normalizeEnum(locked.status());
        if (!(DeploySupport.STATUS_SUBMITTED.equals(st) || DeploySupport.STATUS_IN_REVIEW.equals(st))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "반려할 수 없는 상태입니다.");
        }
        DeployActorApproverInternalResponse actor = deployMapper.selectCurrentStageActorApprover(deployRequestId, actorUserId);
        if (actor == null) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "현재 단계 결재자만 반려할 수 있습니다.");
        }
        int updated = deployMapper.updateApproverDecision(actor.approverRowId(), "REJECT", comment.trim());
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 처리된 결재이거나 반려할 수 없습니다.");
        }
        DeployStageApproverStatsInternalResponse stats = deployMapper.selectStageApproverStats(actor.stageId());
        if (stats == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 통계를 계산하지 못했습니다.");
        }
        deployMapper.updateStageCountsAndStatus(
                actor.stageId(), stats.approveCnt(), stats.rejectCnt(), DeploySupport.STATUS_REJECTED);
        deployMapper.updateDeployRequestAfterDecision(deployRequestId, DeploySupport.STATUS_REJECTED, null);
        deployNotificationService.sendDeployRejectedNotification(
                actorUserId, actorUsername, deployRequestId, locked.requestedBy(), comment.trim());
    }

    private static boolean isStageApprovedComplete(String rule, DeployStageApproverStatsInternalResponse stats) {
        if (stats.rejectCnt() > 0) {
            return false;
        }
        if (DeploySupport.RULE_ANY.equals(rule)) {
            return stats.approveCnt() >= 1;
        }
        if (DeploySupport.RULE_ALL.equals(rule)) {
            return stats.noneCnt() == 0 && stats.approveCnt() == stats.total();
        }
        return false;
    }
}
