package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.deploy.dto.response.DeployDetailApproverResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailItemResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailStageResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailHeaderInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailItemInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStageApproverFlatInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.content.deploy.service.support.DeploySupport;

/**
 * 발행 요청 상세 조회 전용 서비스이다.
 *
 * <p>헤더·항목·단계별 결재자를 조립하고, 현재 사용자가 승인/반려/취소할 수
 * 있는지(canApprove·canReject·canCancel)를 판정한다. 자기 승인 방지(기본 ON)
 * 에서는 요청자 본인의 승인 액션을 비활성화한다.</p>
 */
@Service
@RequiredArgsConstructor
public class DeployDetailQueryService {

    private final DeployMapper deployMapper;
    private final SelfApprovalGuard selfApprovalGuard;

    @Transactional(readOnly = true)
    public DeployDetailResponse getDeployDetail(long deployRequestId, String actorUserId) {
        DeployDetailHeaderInternalResponse header = deployMapper.selectDeployDetailHeader(deployRequestId);
        if (header == null || header.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        List<DeployDetailItemInternalResponse> itemRows =
                Objects.requireNonNullElse(deployMapper.selectDeployDetailItems(deployRequestId), List.of());
        List<DeployStageApproverFlatInternalResponse> flat =
                Objects.requireNonNullElse(deployMapper.selectDeployStageApproversFlat(deployRequestId), List.of());
        return buildDeployDetailResponse(header, itemRows, flat, actorUserId);
    }

    private DeployDetailResponse buildDeployDetailResponse(
            DeployDetailHeaderInternalResponse header,
            List<DeployDetailItemInternalResponse> itemRows,
            List<DeployStageApproverFlatInternalResponse> flat,
            String actorUserId) {
        List<DeployDetailItemResponse> items = itemRows.stream()
                .map(DeployDetailQueryService::toItemResponse)
                .toList();

        Map<Integer, List<DeployStageApproverFlatInternalResponse>> byStage = new TreeMap<>();
        for (DeployStageApproverFlatInternalResponse row : flat) {
            byStage.computeIfAbsent(row.stageNo(), k -> new ArrayList<>()).add(row);
        }
        List<DeployDetailStageResponse> stages = new ArrayList<>();
        for (Map.Entry<Integer, List<DeployStageApproverFlatInternalResponse>> e : byStage.entrySet()) {
            List<DeployDetailApproverResponse> approvers = e.getValue().stream()
                    .sorted(Comparator.comparingInt(DeployStageApproverFlatInternalResponse::sortOrder)
                            .thenComparingLong(DeployStageApproverFlatInternalResponse::approverRowId))
                    .map(r -> new DeployDetailApproverResponse(
                            r.approverRowId(),
                            r.approverUserId(),
                            r.approverUsername(),
                            r.decision(),
                            r.decidedAt(),
                            r.comment()))
                    .toList();
            DeployStageApproverFlatInternalResponse first = e.getValue().get(0);
            stages.add(new DeployDetailStageResponse(
                    e.getKey(), first.rule(), first.stageStatus(), approvers));
        }

        String st = DeploySupport.normalizeEnum(header.status());
        boolean inProgress = DeploySupport.STATUS_SUBMITTED.equals(st) || DeploySupport.STATUS_IN_REVIEW.equals(st);
        boolean canCancel = inProgress && Objects.equals(actorUserId, header.requestedBy());
        // 자기 승인 방지(기본 ON)에서는 요청자 본인에게 승인 액션을 활성화하지 않는다
        // (눌러도 AUTH-008로 거부되는 버튼을 보여주지 않기 위함. 반려는 본인도 가능하다).
        boolean selfApprovalBlocked = selfApprovalGuard.isPreventSelfApproval()
                && Objects.equals(actorUserId, header.requestedBy());
        boolean canAct = inProgress && isCurrentStagePendingApprover(flat, header.currentStageNo(), actorUserId);

        return new DeployDetailResponse(
                header.id(),
                header.requestType(),
                header.priority(),
                header.status(),
                header.requestedBy(),
                header.requestedByUsername(),
                header.requestedAt(),
                header.scheduleAt(),
                header.message(),
                header.currentStageNo(),
                header.approvalLineId(),
                items,
                stages,
                canAct && !selfApprovalBlocked,
                canAct,
                canCancel);
    }

    private static DeployDetailItemResponse toItemResponse(DeployDetailItemInternalResponse row) {
        String title = CommonUtil.blankToNull(row.snapshotTitle());
        if (title == null) {
            title = Objects.requireNonNullElse(row.contentTitleFallback(), "");
        }
        String slug = CommonUtil.blankToNull(row.snapshotSlug());
        String siteNodePath = CommonUtil.blankToNull(row.siteNodePath());
        return new DeployDetailItemResponse(row.id(), row.contentId(), row.revisionId(), title, slug, siteNodePath);
    }

    private static boolean isCurrentStagePendingApprover(
            List<DeployStageApproverFlatInternalResponse> flat, int currentStageNo, String actorUserId) {
        return flat.stream()
                .filter(r -> r.stageNo() == currentStageNo)
                .filter(r -> Objects.equals(r.approverUserId(), actorUserId))
                .anyMatch(r -> "NONE".equals(DeploySupport.normalizeEnum(r.decision())));
    }
}
