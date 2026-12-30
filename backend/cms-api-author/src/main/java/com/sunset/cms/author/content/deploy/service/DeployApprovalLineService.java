package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageApproverFlatInternalResponse;
import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.content.deploy.service.support.DeploySupport;

/**
 * 배포 요청 입력 검증과 사용자 기본 결재 라인 해석.
 */
@Service
@RequiredArgsConstructor
public class DeployApprovalLineService {

    private final DeployMapper deployMapper;
    private final ApprovalLineMapper approvalLineMapper;

    public static List<Long> normalizeIds(List<Long> raw) {
        if (raw == null || raw.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "대상 콘텐츠를 선택해야 합니다.");
        }
        Set<Long> seen = new LinkedHashSet<>();
        for (Long id : raw) {
            if (id == null || id <= 0) {
                continue;
            }
            seen.add(id);
        }
        if (seen.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "대상 콘텐츠를 선택해야 합니다.");
        }
        return List.copyOf(seen);
    }

    public void assertAllContentsExist(List<Long> ids) {
        long found = deployMapper.countContentIds(ids);
        if (found != ids.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않는 콘텐츠가 포함되어 있습니다.");
        }
    }

    public static void validateRequestTypeSchedule(String requestType, OffsetDateTime scheduleAt) {
        boolean isSchedule =
                DeploySupport.REQUEST_TYPE_SCHEDULE_DEPLOY.equals(requestType) || DeploySupport.REQUEST_TYPE_SCHEDULE_CANCEL.equals(requestType);
        if (isSchedule) {
            if (scheduleAt == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "예약 요청은 예약 시각이 필요합니다.");
            }
            if (!scheduleAt.isAfter(java.time.OffsetDateTime.now())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT,
                        "예약 시각은 현재보다 이후여야 합니다. 과거 시각으로 신청하면 승인 즉시 실행됩니다.");
            }
            return;
        }
        if (scheduleAt != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "예약이 아닌 요청에는 예약 시각을 지정할 수 없습니다.");
        }
    }

    public void validateCancelTargetsIfNeeded(String requestType, List<Long> contentIds) {
        boolean isCancel = "CANCEL".equals(requestType) || DeploySupport.REQUEST_TYPE_SCHEDULE_CANCEL.equals(requestType);
        if (!isCancel) {
            return;
        }
        List<Long> published = Objects.requireNonNullElse(deployMapper.selectPublishedContentIdsAmong(contentIds), List.of());
        if (published.size() != contentIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 취소 요청은 서비스 상태가 발행(PUBLISHED)인 콘텐츠만 신청할 수 있습니다.");
        }
    }

    public DeploySupport.ResolvedApprovalLine resolveUserDefaultApprovalLine(String ownerUserId) {
        List<ApprovalLineStageApproverFlatInternalResponse> flat = approvalLineMapper.selectUserDefaultLineFlat(ownerUserId);
        if (flat == null || flat.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 라인이 설정되지 않았습니다.");
        }
        long lineId = flat.get(0).approvalLineId();
        Map<Integer, StageAcc> stageAcc = new LinkedHashMap<>();
        for (ApprovalLineStageApproverFlatInternalResponse r : flat) {
            StageAcc acc = stageAcc.computeIfAbsent(r.stageNo(), k -> new StageAcc(r.stageNo(), DeploySupport.normalizeEnum(r.rule())));
            if (r.approverUserId() != null && !r.approverUserId().isBlank()) {
                acc.approverUserIds.add(r.approverUserId());
            }
        }
        List<DeploySupport.ResolvedStage> stages = stageAcc.values().stream()
                .map(st -> new DeploySupport.ResolvedStage(st.stageNo, st.rule, List.copyOf(st.approverUserIds)))
                .toList();
        for (DeploySupport.ResolvedStage st : stages) {
            if (st.approverUserIds().isEmpty()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 라인에 결재자가 비어있는 단계가 있습니다.");
            }
        }
        return new DeploySupport.ResolvedApprovalLine(lineId, stages);
    }

    private static final class StageAcc {
        final int stageNo;
        final String rule;
        final Set<String> approverUserIds = new LinkedHashSet<>();

        StageAcc(int stageNo, String rule) {
            this.stageNo = stageNo;
            this.rule = rule;
        }
    }
}
