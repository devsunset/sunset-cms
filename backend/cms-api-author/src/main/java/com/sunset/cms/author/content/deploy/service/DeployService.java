package com.sunset.cms.author.content.deploy.service;


import com.sunset.cms.author.content.deploy.dto.response.DeployListResponse;

import com.sunset.cms.author.content.deploy.dto.response.DeployLatestRequestByContentResponse;

import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.request.DeployCheckRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCreateRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployRequestsByContentRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployCheckItemResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployCheckResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployCreateResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailResponse;
import com.sunset.cms.author.content.deploy.dto.request.DeployQueueListInternalRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployContentTitleSlugInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.content.deploy.service.support.DeploySupport;

@Service
@RequiredArgsConstructor
public class DeployService {

    private final DeployMapper deployMapper;
    private final ApprovalLineMapper approvalLineMapper;
    private final GeoPublishReadinessService geoPublishReadinessService;
    private final DeployQueueQueryService queueQueryService;
    private final DeployDetailQueryService detailQueryService;
    private final DeployDecisionService decisionService;
    private final DeployNotificationService deployNotificationService;
    private final DeployApprovalLineService deployApprovalLineService;
    private final SelfApprovalGuard selfApprovalGuard;

    /**
     * 배포 전 검사. SEO/GEO 메타데이터를 실제 콘텐츠 기준으로 판정한다
     * (무조건 PASS 아님). 검사는 경고까지만 내며 배포를 차단하지 않는다.
     */
    @Transactional(readOnly = true)
    public List<DeployCheckResponse> checkMetadata(DeployCheckRequest req) {
        List<Long> ids = DeployApprovalLineService.normalizeIds(req.contentIds());
        deployApprovalLineService.assertAllContentsExist(ids);
        List<DeployCheckResponse> out = new ArrayList<>();
        for (Long id : ids) {
            List<DeployCheckItemResponse> checks = geoPublishReadinessService.deployChecks(id).stream()
                    .map(c -> new DeployCheckItemResponse(c.checkCode(), c.status(), c.message()))
                    .toList();
            out.add(new DeployCheckResponse(id, checks));
        }
        return out;
    }

    @Transactional
    public DeployCreateResponse create(String actorUserId, String actorUsername, DeployCreateRequest req) {
        List<Long> ids = DeployApprovalLineService.normalizeIds(req.contentIds());
        deployApprovalLineService.assertAllContentsExist(ids);

        String requestType = DeploySupport.normalizeEnum(req.requestType());
        String priority = DeploySupport.normalizeEnum(req.priority());
        OffsetDateTime scheduleAt = req.scheduleAt();
        String message = CommonUtil.blankToNull(req.message());

        DeployApprovalLineService.validateRequestTypeSchedule(requestType, scheduleAt);
        deployApprovalLineService.validateCancelTargetsIfNeeded(requestType, ids);

        // 배포 검사(SEO/GEO 경고)를 신청 생성 전에 평가해 결과로 기록한다.
        // 경고가 있어도 배포 신청은 막지 않는다.
        Map<Long, List<GeoCheckResult>> checksByContentId = evaluateDeployChecks(ids);

        DeploySupport.ResolvedApprovalLine line = deployApprovalLineService.resolveUserDefaultApprovalLine(actorUserId);
        assertApprovalLineCompletable(actorUserId, line);

        Map<String, Object> requestIdHolder = new HashMap<>();
        deployMapper.insertDeployRequestAndReturnId(
                requestType,
                priority,
                actorUserId,
                scheduleAt,
                message,
                line.approvalLineId(),
                requestIdHolder
        );
        Object requestIdRaw = requestIdHolder.get("id");
        if (!(requestIdRaw instanceof Number requestNum) || requestNum.longValue() <= 0L) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "발행 신청 ID를 생성하지 못했습니다.");
        }
        long requestId = requestNum.longValue();

        List<DeployContentTitleSlugInternalResponse> titleSlugRows =
                Objects.requireNonNullElse(deployMapper.selectContentTitleSlugByIds(ids), List.of());
        Map<Long, DeployContentTitleSlugInternalResponse> titleSlugByContentId = titleSlugRows.stream()
                .collect(Collectors.toMap(DeployContentTitleSlugInternalResponse::contentId, Function.identity(), (a, b) -> a));

        insertDeployRequestItemsWithSnapshots(requestId, requestType, ids, titleSlugByContentId);
        insertDeployCheckResults(requestId, ids, checksByContentId);
        insertDeployStagesForLine(requestId, line);

        deployNotificationService.sendNotificationsOnSubmit(
                actorUserId,
                CommonUtil.blankToNull(actorUsername),
                requestId,
                requestType,
                priority,
                ids.size(),
                line.stages()
        );

        return new DeployCreateResponse(
                requestId,
                requestType,
                priority,
                DeploySupport.STATUS_SUBMITTED,
                OffsetDateTime.now(),
                scheduleAt,
                ids
        );
    }

    /**
     * 자기 승인 방지(기본 ON)에서는 승인할 수 없는 결재 라인으로 신청을 만들지 않는다.
     *
     * <p>부트스트랩 단일 관리자의 기본 라인은 결재자가 본인뿐이라, 신청을 받아 두면
     * 승인 단계에서 AUTH-008로 막혀 발행이 영원히 진행되지 않는다. 신청 시점에
     * 해결 방법을 안내해 막다른 신청이 쌓이지 않게 한다. ANY 단계는 본인 외
     * 결재자가 한 명이라도 있으면, ALL 단계는 본인이 결재자에 포함되지 않으면
     * 완료할 수 있다.</p>
     */
    private void assertApprovalLineCompletable(
            String actorUserId, DeploySupport.ResolvedApprovalLine line) {
        if (!selfApprovalGuard.isPreventSelfApproval()) {
            return;
        }
        for (DeploySupport.ResolvedStage stage : line.stages()) {
            boolean includesActor = stage.approverUserIds().stream()
                    .anyMatch(id -> id != null && id.trim().equals(actorUserId));
            boolean hasOtherApprover = stage.approverUserIds().stream()
                    .anyMatch(id -> id != null && !id.isBlank() && !id.trim().equals(actorUserId));
            boolean completable = DeploySupport.RULE_ALL.equals(stage.rule())
                    ? !includesActor
                    : hasOtherApprover;
            if (!completable) {
                throw new BusinessException(
                        ErrorCode.SELF_APPROVAL_NOT_ALLOWED,
                        "결재 라인 " + stage.stageNo() + "단계에 본인 외 승인자가 없어 발행할 수 없습니다"
                                + "(자기 승인 방지 기본 ON). 발행 결재 권한이 있는 다른 사용자를 추가해"
                                + " 결재 라인에 지정하거나, 단일 관리자 운영이면"
                                + " CMS_APPROVAL_PREVENT_SELF_APPROVAL=false로 자기 승인 방지를 끄고 재기동하세요.");
            }
        }
    }

    private void insertDeployRequestItemsWithSnapshots(
            long requestId,
            String requestType,
            List<Long> ids,
            Map<Long, DeployContentTitleSlugInternalResponse> titleSlugByContentId) {
        // 발행·예약 발행 신청은 신청 시점 작업 리비전을 고정한다. 승인 후 실행 시점의
        // 활성 리비전을 발행하면 승인받지 않은 수정본이 나갈 수 있다.
        boolean pinRevision = "DEPLOY".equals(requestType)
                || DeploySupport.REQUEST_TYPE_SCHEDULE_DEPLOY.equals(requestType);
        for (Long contentId : ids) {
            Map<String, Object> snapshot = new LinkedHashMap<>();
            DeployContentTitleSlugInternalResponse ts = titleSlugByContentId.get(contentId);
            if (ts != null) {
                String snapTitle = CommonUtil.blankToNull(ts.title());
                if (snapTitle != null) {
                    snapshot.put(DeploySupport.KEY_TITLE, snapTitle);
                }
                String snapSlug = CommonUtil.blankToNull(ts.slug());
                if (snapSlug != null) {
                    snapshot.put(DeploySupport.KEY_SLUG, snapSlug);
                }
            }
            Long revisionId = pinRevision
                    ? deployMapper.selectActiveRevisionIdByContentId(contentId) : null;
            if (pinRevision && revisionId != null) {
                snapshot.put("revisionId", revisionId);
            }
            deployMapper.insertDeployRequestItem(requestId, contentId, revisionId, snapshot);
        }
    }

    private Map<Long, List<GeoCheckResult>> evaluateDeployChecks(List<Long> ids) {
        Map<Long, List<GeoCheckResult>> byContentId = new LinkedHashMap<>();
        for (Long id : ids) {
            byContentId.put(id, geoPublishReadinessService.deployChecks(id));
        }
        return byContentId;
    }

    /**
     * 검사 결과 적재. cms_deploy_request_check는 요청 내 코드 유일이라
     * 콘텐츠 여러 건이면 코드별 최악 상태(FAIL &gt; WARN &gt; PASS)로 합치고
     * 메시지에 콘텐츠 ID를 남긴다.
     */
    private void insertDeployCheckResults(
            long requestId, List<Long> ids, Map<Long, List<GeoCheckResult>> checksByContentId) {
        Map<String, GeoCheckResult> worstByCode = new LinkedHashMap<>();
        Map<String, List<String>> messagesByCode = new LinkedHashMap<>();
        for (Long id : ids) {
            for (GeoCheckResult check : checksByContentId.getOrDefault(id, List.of())) {
                GeoCheckResult current = worstByCode.get(check.checkCode());
                if (current == null || statusRank(check.status()) > statusRank(current.status())) {
                    worstByCode.put(check.checkCode(), check);
                }
                if (check.message() != null && !check.message().isBlank()) {
                    messagesByCode.computeIfAbsent(check.checkCode(), k -> new ArrayList<>())
                            .add("콘텐츠 " + id + ": " + check.message());
                }
            }
        }
        for (GeoCheckResult check : worstByCode.values()) {
            List<String> messages = messagesByCode.getOrDefault(check.checkCode(), List.of());
            deployMapper.insertCheckResult(
                    requestId, check.checkCode(), check.status(),
                    messages.isEmpty() ? null : String.join(" / ", messages));
        }
    }

    private static int statusRank(String status) {
        return switch (status == null ? "" : status) {
            case "FAIL" -> 2;
            case "WARN" -> 1;
            default -> 0;
        };
    }

    private void insertDeployStagesForLine(long requestId, DeploySupport.ResolvedApprovalLine line) {
        for (DeploySupport.ResolvedStage stage : line.stages()) {
            Map<String, Object> stageIdHolder = new HashMap<>();
            deployMapper.insertStageAndReturnId(requestId, stage.stageNo(), stage.rule(), stageIdHolder);
            Object stageIdRaw = stageIdHolder.get("id");
            if (!(stageIdRaw instanceof Number stageNum) || stageNum.longValue() <= 0L) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 단계 ID를 생성하지 못했습니다.");
            }
            long stageId = stageNum.longValue();
            for (int i = 0; i < stage.approverUserIds().size(); i++) {
                deployMapper.insertStageApprover(stageId, stage.approverUserIds().get(i), i);
            }
        }
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<DeployListResponse> listMyRequested(String actorUserId, int page, int size, String status) {
        return queueQueryService.listMyRequested(actorUserId, page, size, status);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<DeployListResponse> searchQueue(DeployQueueListInternalRequest raw) {
        return queueQueryService.searchQueue(raw);
    }

    @Transactional(readOnly = true)
    public DeployQueueSummaryResponse summarizeQueue(DeployQueueListInternalRequest query) {
        return queueQueryService.summarizeQueue(query);
    }

    @Transactional(readOnly = true)
    public List<DeployLatestRequestByContentResponse> latestRequestsByContentIds(DeployRequestsByContentRequest req) {
        List<Long> ids = DeployApprovalLineService.normalizeIds(req.contentIds());
        // 콘텐츠 존재 검증은 check/create와 동일하게 유지 (유효하지 않은 ID 혼입 방지)
        deployApprovalLineService.assertAllContentsExist(ids);
        return DeployLatestRequestByContentResponse.fromList(deployMapper.selectLatestRequestsByContentIds(ids));
    }

    @Transactional
    public void cancelMyRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "요청 취소 사유를 입력해 주세요.");
        }
        DeployStatusInternalResponse locked = deployMapper.selectStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        if (!Objects.equals(locked.requestedBy(), actorUserId)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "요청자만 발행 신청을 취소할 수 있습니다.");
        }
        String s = DeploySupport.normalizeEnum(locked.status());
        if (!(DeploySupport.STATUS_SUBMITTED.equals(s) || DeploySupport.STATUS_IN_REVIEW.equals(s))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "진행 중인 발행 신청만 취소할 수 있습니다.");
        }
        int updated = deployMapper.cancelByRequester(deployRequestId, actorUserId);
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 취소할 수 없습니다.");
        }

        List<String> currentApprovers =
                Objects.requireNonNullElse(deployMapper.selectCurrentStageApproverIds(deployRequestId), List.of());
        deployNotificationService.sendNotificationsOnCancel(
                actorUserId,
                CommonUtil.blankToNull(actorUsername),
                deployRequestId,
                currentApprovers,
                comment.trim());
    }

    @Transactional(readOnly = true)
    public DeployDetailResponse getDeployDetail(long deployRequestId, String actorUserId) {
        return detailQueryService.getDeployDetail(deployRequestId, actorUserId);
    }

    @Transactional
    public void approveDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        decisionService.approveDeployRequest(actorUserId, actorUsername, deployRequestId, comment);
    }

    @Transactional
    public void rejectDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        decisionService.rejectDeployRequest(actorUserId, actorUsername, deployRequestId, comment);
    }
}
