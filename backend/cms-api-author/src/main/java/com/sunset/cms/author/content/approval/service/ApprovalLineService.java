package com.sunset.cms.author.content.approval.service;

import com.sunset.cms.author.content.approval.dto.request.ApprovalLineMePutRequest;
import com.sunset.cms.author.content.approval.dto.request.ApprovalLineStageWriteRequest;
import com.sunset.cms.author.content.approval.dto.response.ApprovalLineMeResponse;
import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageApproverResponse;
import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageResponse;
import com.sunset.cms.author.content.approval.dto.row.ApprovalLineStageApproverFlatRow;
import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * ApprovalLineService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
public class ApprovalLineService {

    private final ApprovalLineMapper approvalLineMapper;
    private final SelfApprovalGuard selfApprovalGuard;

    public ApprovalLineService(ApprovalLineMapper approvalLineMapper, SelfApprovalGuard selfApprovalGuard) {
        this.approvalLineMapper = approvalLineMapper;
        this.selfApprovalGuard = selfApprovalGuard;
    }

    @Transactional(readOnly = true)
    public ApprovalLineMeResponse getMe(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return getMyUserDefaultLineInternal(principal.userId());
    }

    @Transactional
    public ApprovalLineMeResponse putMe(ApprovalLineMePutRequest request, Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        // 자기 승인 방지(기본 ON)에서는 최고 관리자도 본인을 결재자로 지정할 수 없다.
        // 본인만 결재자인 라인은 승인 단계에서 AUTH-008로 막혀 발행이 진행되지 않기 때문이다.
        boolean allowSelfApprover = !selfApprovalGuard.isPreventSelfApproval();
        return saveMyUserDefaultLineInternal(principal.userId(), request, allowSelfApprover);
    }

    private ApprovalLineMeResponse getMyUserDefaultLineInternal(String ownerUserId) {
        List<ApprovalLineStageApproverFlatRow> flat = approvalLineMapper.selectUserDefaultLineFlat(ownerUserId);
        return buildMeResponseFromFlat(flat);
    }

    private ApprovalLineMeResponse saveMyUserDefaultLineInternal(
            String ownerUserId, ApprovalLineMePutRequest request, boolean allowSelfApprover) {
        validateRequest(ownerUserId, request, allowSelfApprover);

        // 사용자 기본 라인 확보(없으면 생성)
        Long lineId = approvalLineMapper.selectUserDefaultLineId(ownerUserId);
        if (lineId == null) {
            try {
                Map<String, Object> lineIdHolder = new HashMap<>();
                approvalLineMapper.insertUserDefaultLineAndReturnId(ownerUserId, "나의 결재 라인", lineIdHolder);
                Object lineIdRaw = lineIdHolder.get("id");
                if (lineIdRaw instanceof Number n && n.longValue() > 0) {
                    lineId = n.longValue();
                }
            } catch (DuplicateKeyException e) {
                // 동시 생성 경쟁 시 재조회
                lineId = approvalLineMapper.selectUserDefaultLineId(ownerUserId);
            }
        }
        if (lineId == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 라인 ID를 확보하지 못했습니다.");
        }

        // 전체 replace (stage 삭제 시 approver는 ON DELETE CASCADE)
        approvalLineMapper.deleteStagesByLineId(lineId);

        for (ApprovalLineStageWriteRequest s : request.stages()) {
            Map<String, Object> stageIdHolder = new HashMap<>();
            approvalLineMapper.insertStageAndReturnId(lineId, s.stageNo(), normalizeRule(s.rule()), stageIdHolder);
            Object stageIdRaw = stageIdHolder.get("id");
            if (!(stageIdRaw instanceof Number stageNum) || stageNum.longValue() <= 0L) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 단계 ID를 생성하지 못했습니다.");
            }
            long stageId = stageNum.longValue();
            List<String> ids = distinctPreserveOrder(s.approverUserIds());
            for (int i = 0; i < ids.size(); i++) {
                approvalLineMapper.insertStageApprover(stageId, ids.get(i), i);
            }
        }
        List<ApprovalLineStageApproverFlatRow> flat = approvalLineMapper.selectUserDefaultLineFlat(ownerUserId);
        return buildMeResponseFromFlat(flat);
    }

    private static String normalizeRule(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.toUpperCase(Locale.ROOT);
    }

    private void validateRequest(String ownerUserId, ApprovalLineMePutRequest request, boolean allowSelfApprover) {
        if (request == null || request.stages() == null || request.stages().isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 단계를 1개 이상 설정해야 합니다.");
        }
        List<ApprovalLineStageWriteRequest> stages = request.stages();
        validateStageNumbers(stages);
        List<String> approverIds = validateStagesAndCollectApproverIds(ownerUserId, stages, allowSelfApprover);
        validateApproverUsersExist(approverIds);
    }

    private static void validateStageNumbers(List<ApprovalLineStageWriteRequest> stages) {
        int max = 0;
        Set<Integer> seenStageNos = new LinkedHashSet<>();
        for (ApprovalLineStageWriteRequest s : stages) {
            if (s == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 단계 정보가 비어 있습니다.");
            }
            if (s.stageNo() < 1) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 단계 번호는 1 이상이어야 합니다.");
            }
            if (!seenStageNos.add(s.stageNo())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 단계 번호가 중복되었습니다.");
            }
            max = Math.max(max, s.stageNo());
        }
        for (int i = 1; i <= max; i++) {
            if (!seenStageNos.contains(i)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 단계 번호는 1부터 연속이어야 합니다.");
            }
        }
    }

    private static List<String> validateStagesAndCollectApproverIds(
            String ownerUserId,
            List<ApprovalLineStageWriteRequest> stages,
            boolean allowSelfApprover
    ) {
        List<String> allApproverIds = new ArrayList<>();
        for (ApprovalLineStageWriteRequest s : stages) {
            validateStageRule(s);
            List<String> ids = validateAndNormalizeStageApproverIds(s);
            for (String id : ids) {
                validateApproverIdNotSelf(ownerUserId, id, allowSelfApprover);
                allApproverIds.add(id);
            }
        }
        return distinctPreserveOrder(allApproverIds);
    }

    private static void validateStageRule(ApprovalLineStageWriteRequest s) {
        String rule = normalizeRule(s.rule());
        if (!"ALL".equals(rule) && !"ANY".equals(rule)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 규칙은 ALL 또는 ANY 여야 합니다.");
        }
    }

    private static List<String> validateAndNormalizeStageApproverIds(ApprovalLineStageWriteRequest s) {
        if (s.approverUserIds() == null || s.approverUserIds().isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "각 단계에 결재자를 1명 이상 지정해야 합니다.");
        }
        List<String> ids = distinctPreserveOrder(s.approverUserIds());
        if (ids.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "각 단계에 결재자를 1명 이상 지정해야 합니다.");
        }
        for (String id : ids) {
            if (id == null || id.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재자 ID가 올바르지 않습니다.");
            }
        }
        return ids;
    }

    private static void validateApproverIdNotSelf(
            String ownerUserId, String approverUserId, boolean allowSelfApprover) {
        if (!allowSelfApprover && Objects.equals(approverUserId, ownerUserId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "자기 승인 방지(기본 ON)에서는 본인을 결재자로 지정할 수 없습니다."
                            + " 발행 결재 권한이 있는 다른 사용자를 지정하거나, 단일 관리자 운영이면"
                            + " CMS_APPROVAL_PREVENT_SELF_APPROVAL=false로 자기 승인 방지를 끄고 재기동하세요.");
        }
    }

    private void validateApproverUsersExist(List<String> approverIds) {
        if (approverIds == null || approverIds.isEmpty()) {
            return;
        }
        long found = approvalLineMapper.countUsersByIds(approverIds);
        if (found != approverIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않는 결재자가 포함되어 있습니다.");
        }
    }

    private static ApprovalLineMeResponse buildMeResponseFromFlat(List<ApprovalLineStageApproverFlatRow> flat) {
        if (flat == null || flat.isEmpty()) {
            return ApprovalLineMeResponse.empty();
        }
        Long lineId = flat.get(0).approvalLineId();
        Map<Long, StageAcc> stageMap = new LinkedHashMap<>();
        for (ApprovalLineStageApproverFlatRow r : flat) {
            StageAcc acc = stageMap.computeIfAbsent(r.stageId(), k -> new StageAcc(r.stageNo(), r.rule()));
            if (r.approverUserId() != null && !r.approverUserId().isBlank()) {
                acc.approvers.add(new ApprovalLineStageApproverResponse(
                        r.approverUserId(),
                        r.approverUsername()
                ));
            }
        }
        List<ApprovalLineStageResponse> stages = stageMap.values().stream()
                .sorted(Comparator.comparingInt(s -> s.stageNo))
                .map(s -> new ApprovalLineStageResponse(s.stageNo, s.rule, List.copyOf(s.approvers)))
                .toList();
        return new ApprovalLineMeResponse(lineId, "USER_DEFAULT", stages);
    }

    private static List<String> distinctPreserveOrder(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        Set<String> seen = new LinkedHashSet<>();
        for (String v : raw) {
            if (v == null || v.isBlank()) {
                continue;
            }
            seen.add(v);
        }
        return List.copyOf(seen);
    }

    private static final class StageAcc {
        final int stageNo;
        final String rule;
        final List<ApprovalLineStageApproverResponse> approvers = new ArrayList<>();

        StageAcc(int stageNo, String rule) {
            this.stageNo = stageNo;
            this.rule = rule;
        }
    }
}

