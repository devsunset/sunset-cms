package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.approvalline.dto.row.ApprovalLineStageApproverFlatRow;
import com.sunset.cms.author.content.approvalline.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.request.DeployCheckRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCreateRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployRequestsByContentRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployCheckItemResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployCheckResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployCreateResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailApproverResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailItemResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailStageResponse;
import com.sunset.cms.author.content.deploy.dto.query.DeployQueueBaseFilterParams;
import com.sunset.cms.author.content.deploy.dto.query.DeployQueueListPaging;
import com.sunset.cms.author.content.deploy.dto.query.DeployQueueListQuery;
import com.sunset.cms.author.content.deploy.dto.query.DeployQueueScopedFilters;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.row.DeployActorApproverRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployContentTitleSlugRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployDetailHeaderRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployDetailItemRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployLatestRequestByContentRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployListRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStageApproverFlatRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStageApproverStatsRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStatusCountRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStatusRow;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.geo.service.GeoPublishReadinessService;
import com.sunset.cms.author.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.author.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.notification.service.NotificationFacade;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import java.time.OffsetDateTime;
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
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * DeployService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class DeployService {

    private static final int MAX_LIST_PAGE_SIZE = 100;

    private final DeployMapper deployMapper;
    private final ApprovalLineMapper approvalLineMapper;
    private final NotificationFacade notificationFacade;
    private final GeoPublishReadinessService geoPublishReadinessService;

    private static final String TEMPLATE_DEPLOY_REQUEST_SUBMITTED = "DEPLOY_REQUEST_SUBMITTED";
    private static final String TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED = "DEPLOY_REQUEST_ACTION_REQUIRED";
    private static final String TEMPLATE_DEPLOY_REQUEST_CANCELLED = "DEPLOY_REQUEST_CANCELLED";
    private static final String TEMPLATE_APPROVAL_REJECTED = "APPROVAL_REJECTED";
    private static final String TEMPLATE_APPROVAL_APPROVED = "APPROVAL_APPROVED";
    private static final String ROUTE_KEY_DEPLOY_REQUEST_DETAIL = "DEPLOY_REQUEST_DETAIL";

    private static final String STATUS_SUBMITTED = "SUBMITTED";
    private static final String STATUS_IN_REVIEW = "IN_REVIEW";
    private static final String STATUS_APPROVED = "APPROVED";
    private static final String STATUS_REJECTED = "REJECTED";
    private static final String STATUS_PENDING = "PENDING";

    /** 알림 템플릿 파라미터 키(중복 문자열 제거). */
    private static final String TEMPLATE_PARAM_SENDER = "sender";
    private static final String TEMPLATE_PARAM_LINK_LABEL = "linkLabel";
    private static final String TEMPLATE_PARAM_CANCEL_REASON = "cancelReason";
    private static final String TEMPLATE_PARAM_REQUEST_MESSAGE = "requestMessage";
    private static final String TEMPLATE_PARAM_CONTENT_TITLES = "contentTitles";
    /** 스냅샷 JSON·알림 템플릿 파라미터 공통 키(S1192). */
    private static final String KEY_TITLE = "title";
    private static final String KEY_SLUG = "slug";

    private static final String RULE_ANY = "ANY";
    private static final String RULE_ALL = "ALL";

    private static final String QUEUE_SORT_KEY_REQUESTED_AT = "requestedAt";
    private static final String REQUEST_TYPE_SCHEDULE_DEPLOY = "SCHEDULE_DEPLOY";
    private static final String REQUEST_TYPE_SCHEDULE_CANCEL = "SCHEDULE_CANCEL";

    /** 발행(Deploy) 큐 목록 정렬 키(프론트 sortBy와 동일). */
    private static final Set<String> QUEUE_SORT_KEYS = Set.of(
            "id",
            "requestType",
            "priority",
            "status",
            "requestedByUsername",
            "currentStageNo",
            "itemCount",
            QUEUE_SORT_KEY_REQUESTED_AT,
            "scheduleAt"
    );

    /**
     * 배포 전 검사. SEO/GEO 메타데이터와 금융 규칙(출처·기준일·면책·검수)을
     * 실제 콘텐츠 기준으로 판정한다(무조건 PASS 아님).
     * 금융 게이트 모드는 CMS_GEO_PUBLISH_GATE_MODE(WARN 기본/BLOCK).
     */
    @Transactional(readOnly = true)
    public List<DeployCheckResponse> checkMetadata(DeployCheckRequest req) {
        List<Long> ids = normalizeIds(req.contentIds());
        assertAllContentsExist(ids);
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
        List<Long> ids = normalizeIds(req.contentIds());
        assertAllContentsExist(ids);

        String requestType = normalizeEnum(req.requestType());
        String priority = normalizeEnum(req.priority());
        OffsetDateTime scheduleAt = req.scheduleAt();
        String message = CommonUtil.blankToNull(req.message());

        validateRequestTypeSchedule(requestType, scheduleAt);
        validateCancelTargetsIfNeeded(requestType, ids);

        // 배포 검사(SEO/GEO + 금융 규칙)를 신청 생성 전에 평가한다.
        // BLOCK 모드에서 금융 규칙 FAIL이면 신청 자체를 만들지 않는다.
        // 발행 취소(CANCEL/SCHEDULE_CANCEL)는 게이트로 막지 않는다.
        Map<Long, List<GeoCheckResult>> checksByContentId = evaluateDeployChecks(ids);
        boolean deployType = !"CANCEL".equals(requestType)
                && !REQUEST_TYPE_SCHEDULE_CANCEL.equals(requestType);
        if (deployType) {
            assertNoBlockingDeployFailure(ids, checksByContentId);
        }

        ResolvedApprovalLine line = resolveUserDefaultApprovalLine(actorUserId);

        Map<String, Object> requestIdHolder = new HashMap<>();
        deployMapper.insertDeployRequestAndReturnId(
                requestType,
                priority,
                actorUserId,
                scheduleAt,
                message,
                line.approvalLineId,
                requestIdHolder
        );
        Object requestIdRaw = requestIdHolder.get("id");
        if (!(requestIdRaw instanceof Number requestNum) || requestNum.longValue() <= 0L) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "발행 신청 ID를 생성하지 못했습니다.");
        }
        long requestId = requestNum.longValue();

        List<DeployContentTitleSlugRow> titleSlugRows =
                Objects.requireNonNullElse(deployMapper.selectContentTitleSlugByIds(ids), List.of());
        Map<Long, DeployContentTitleSlugRow> titleSlugByContentId = titleSlugRows.stream()
                .collect(Collectors.toMap(DeployContentTitleSlugRow::contentId, Function.identity(), (a, b) -> a));

        insertDeployRequestItemsWithSnapshots(requestId, ids, titleSlugByContentId);
        insertDeployCheckResults(requestId, ids, checksByContentId);
        insertDeployStagesForLine(requestId, line);

        sendNotificationsOnSubmit(
                actorUserId,
                CommonUtil.blankToNull(actorUsername),
                requestId,
                requestType,
                priority,
                ids.size(),
                line.stages
        );

        return new DeployCreateResponse(
                requestId,
                requestType,
                priority,
                STATUS_SUBMITTED,
                OffsetDateTime.now(),
                scheduleAt,
                ids
        );
    }

    private void insertDeployRequestItemsWithSnapshots(
            long requestId,
            List<Long> ids,
            Map<Long, DeployContentTitleSlugRow> titleSlugByContentId) {
        for (Long contentId : ids) {
            Map<String, Object> snapshot = new LinkedHashMap<>();
            DeployContentTitleSlugRow ts = titleSlugByContentId.get(contentId);
            if (ts != null) {
                String snapTitle = CommonUtil.blankToNull(ts.title());
                if (snapTitle != null) {
                    snapshot.put(KEY_TITLE, snapTitle);
                }
                String snapSlug = CommonUtil.blankToNull(ts.slug());
                if (snapSlug != null) {
                    snapshot.put(KEY_SLUG, snapSlug);
                }
            }
            deployMapper.insertDeployRequestItem(requestId, contentId, null, snapshot);
        }
    }

    private Map<Long, List<GeoCheckResult>> evaluateDeployChecks(List<Long> ids) {
        Map<Long, List<GeoCheckResult>> byContentId = new LinkedHashMap<>();
        for (Long id : ids) {
            byContentId.put(id, geoPublishReadinessService.deployChecks(id));
        }
        return byContentId;
    }

    private void assertNoBlockingDeployFailure(
            List<Long> ids, Map<Long, List<GeoCheckResult>> checksByContentId) {
        List<String> failures = new ArrayList<>();
        for (Long id : ids) {
            for (GeoCheckResult check : checksByContentId.getOrDefault(id, List.of())) {
                if ("FAIL".equals(check.status())) {
                    failures.add("콘텐츠 " + id + " " + check.checkCode()
                            + (check.message() == null ? "" : ": " + check.message()));
                }
            }
        }
        if (!failures.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "금융 콘텐츠 배포 규칙을 충족하지 못해 배포 신청을 만들 수 없습니다. "
                            + String.join(" / ", failures));
        }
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

    private void insertDeployStagesForLine(long requestId, ResolvedApprovalLine line) {
        for (ResolvedStage stage : line.stages) {
            Map<String, Object> stageIdHolder = new HashMap<>();
            deployMapper.insertStageAndReturnId(requestId, stage.stageNo, stage.rule, stageIdHolder);
            Object stageIdRaw = stageIdHolder.get("id");
            if (!(stageIdRaw instanceof Number stageNum) || stageNum.longValue() <= 0L) {
                throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 단계 ID를 생성하지 못했습니다.");
            }
            long stageId = stageNum.longValue();
            for (int i = 0; i < stage.approverUserIds.size(); i++) {
                deployMapper.insertStageApprover(stageId, stage.approverUserIds.get(i), i);
            }
        }
    }

    @Transactional(readOnly = true)
    public SearchResult<DeployListRow> listMyRequested(String actorUserId, int page, int size, String status) {
        int p = CommonUtil.normalizePage(page);
        int s = CommonUtil.normalizePageSize(size, MAX_LIST_PAGE_SIZE, 20);
        int offset = p * s;
        List<DeployListRow> items = Objects.requireNonNullElse(
                deployMapper.selectRequestedList(actorUserId, CommonUtil.blankToNull(status), offset, s),
                List.of());
        long total = deployMapper.countRequestedList(actorUserId, CommonUtil.blankToNull(status));
        return SearchResult.of(total, p, s, items);
    }

    @Transactional(readOnly = true)
    public SearchResult<DeployListRow> searchQueue(DeployQueueListQuery raw) {
        if (raw == null) {
            return SearchResult.of(0L, 0, 20, List.of());
        }
        int page = CommonUtil.normalizePage(raw.page());
        int size = CommonUtil.normalizePageSize(raw.size(), MAX_LIST_PAGE_SIZE, 20);
        DeployQueueListQuery query = new DeployQueueListQuery(
                page,
                size,
                raw.status(),
                raw.requestType(),
                raw.priority(),
                raw.requestedFrom(),
                raw.requestedTo(),
                raw.requesterQuery(),
                raw.contentTitleQuery(),
                raw.approverNameQuery(),
                raw.stageNo(),
                raw.requestedByUserId(),
                raw.currentApproverUserId(),
                raw.sortBy(),
                raw.sortDir());
        List<DeployListRow> items = listQueue(query);
        long total = countQueue(query);
        return SearchResult.of(total, page, size, items);
    }

    private List<DeployListRow> listQueue(DeployQueueListQuery query) {
        int p = CommonUtil.normalizePage(query.page());
        int s = CommonUtil.normalizePageSize(query.size(), MAX_LIST_PAGE_SIZE, 20);
        int offset = p * s;
        String sb = normalizeQueueSortBy(query.sortBy());
        boolean desc = normalizeQueueSortDesc(query.sortDir());
        DeployQueueScopedFilters q = new DeployQueueScopedFilters(
                buildQueueBaseFilter(query),
                normalizeFilter(query.status()));
        DeployQueueListPaging paging = new DeployQueueListPaging(sb, desc, offset, s);
        return Objects.requireNonNullElse(deployMapper.selectQueueList(q, paging), List.of());
    }

    private long countQueue(DeployQueueListQuery query) {
        DeployQueueScopedFilters q = new DeployQueueScopedFilters(
                buildQueueBaseFilter(query),
                normalizeFilter(query.status()));
        return deployMapper.countQueueList(q);
    }

    @Transactional(readOnly = true)
    public DeployQueueSummaryResponse summarizeQueue(DeployQueueListQuery query) {
        DeployQueueScopedFilters q = new DeployQueueScopedFilters(buildQueueBaseFilter(query), null);
        List<DeployStatusCountRow> rows =
                Objects.requireNonNullElse(deployMapper.selectQueueStatusCounts(q), List.of());
        Map<String, Long> countByStatus = new LinkedHashMap<>();
        long total = 0L;
        for (DeployStatusCountRow row : rows) {
            if (row.status() != null && !row.status().isBlank()) {
                countByStatus.put(row.status(), row.cnt());
                total += row.cnt();
            }
        }
        return new DeployQueueSummaryResponse(total, countByStatus);
    }

    @Transactional(readOnly = true)
    public List<DeployLatestRequestByContentRow> latestRequestsByContentIds(DeployRequestsByContentRequest req) {
        List<Long> ids = normalizeIds(req.contentIds());
        // 콘텐츠 존재 검증은 check/create와 동일하게 유지 (유효하지 않은 ID 혼입 방지)
        assertAllContentsExist(ids);
        return Objects.requireNonNullElse(deployMapper.selectLatestRequestsByContentIds(ids), List.of());
    }

    @Transactional
    public void cancelMyRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "요청 취소 사유를 입력해 주세요.");
        }
        DeployStatusRow locked = deployMapper.findStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        if (!Objects.equals(locked.requestedBy(), actorUserId)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "요청자만 발행 신청을 취소할 수 있습니다.");
        }
        String s = normalizeEnum(locked.status());
        if (!(STATUS_SUBMITTED.equals(s) || STATUS_IN_REVIEW.equals(s))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "진행 중인 발행 신청만 취소할 수 있습니다.");
        }
        int updated = deployMapper.cancelByRequester(deployRequestId, actorUserId);
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 취소할 수 없습니다.");
        }

        List<String> currentApprovers =
                Objects.requireNonNullElse(deployMapper.selectCurrentStageApproverIds(deployRequestId), List.of());
        sendNotificationsOnCancel(
                actorUserId,
                CommonUtil.blankToNull(actorUsername),
                deployRequestId,
                currentApprovers,
                comment.trim());
    }

    @Transactional(readOnly = true)
    public DeployDetailResponse getDeployDetail(long deployRequestId, String actorUserId) {
        DeployDetailHeaderRow header = deployMapper.selectDeployDetailHeader(deployRequestId);
        if (header == null || header.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        List<DeployDetailItemRow> itemRows =
                Objects.requireNonNullElse(deployMapper.selectDeployDetailItems(deployRequestId), List.of());
        List<DeployStageApproverFlatRow> flat =
                Objects.requireNonNullElse(deployMapper.selectDeployStageApproversFlat(deployRequestId), List.of());
        return buildDeployDetailResponse(header, itemRows, flat, actorUserId);
    }

    @Transactional
    public void approveDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 의견을 입력해 주세요.");
        }
        DeployStatusRow locked = deployMapper.findStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        String st = normalizeEnum(locked.status());
        if (!(STATUS_SUBMITTED.equals(st) || STATUS_IN_REVIEW.equals(st))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재할 수 없는 상태입니다.");
        }
        DeployActorApproverRow actor = deployMapper.selectCurrentStageActorApprover(deployRequestId, actorUserId);
        if (actor == null) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "현재 단계 결재자만 승인할 수 있습니다.");
        }
        int updated = deployMapper.updateApproverDecision(
                actor.approverRowId(), "APPROVE", comment.trim());
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 처리된 결재이거나 승인할 수 없습니다.");
        }
        DeployStageApproverStatsRow stats = deployMapper.selectStageApproverStats(actor.stageId());
        if (stats == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 통계를 계산하지 못했습니다.");
        }
        String rule = normalizeEnum(actor.rule());
        boolean stageDone = isStageApprovedComplete(rule, stats);
        if (!stageDone) {
            deployMapper.updateStageCountsAndStatus(
                    actor.stageId(), stats.approveCnt(), stats.rejectCnt(), STATUS_PENDING);
            if (STATUS_SUBMITTED.equals(st)) {
                deployMapper.updateDeployRequestAfterDecision(deployRequestId, STATUS_IN_REVIEW, null);
            }
            return;
        }
        deployMapper.updateStageCountsAndStatus(
                actor.stageId(), stats.approveCnt(), stats.rejectCnt(), STATUS_APPROVED);
        Integer maxStage = deployMapper.selectMaxStageNo(deployRequestId);
        int current = locked.currentStageNo();
        if (maxStage == null || current >= maxStage) {
            deployMapper.updateDeployRequestAfterDecision(deployRequestId, STATUS_APPROVED, null);
            sendDeployFullyApprovedNotification(actorUserId, actorUsername, deployRequestId, locked.requestedBy());
            return;
        }
        int nextStage = current + 1;
        deployMapper.updateDeployRequestAfterDecision(deployRequestId, STATUS_IN_REVIEW, nextStage);
        sendDeployNextStageNotification(actorUserId, actorUsername, deployRequestId, nextStage);
    }

    @Transactional
    public void rejectDeployRequest(String actorUserId, String actorUsername, long deployRequestId, String comment) {
        if (comment == null || comment.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 의견을 입력해 주세요.");
        }
        DeployStatusRow locked = deployMapper.findStatusForUpdate(deployRequestId);
        if (locked == null || locked.id() <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 신청을 찾을 수 없습니다.");
        }
        String st = normalizeEnum(locked.status());
        if (!(STATUS_SUBMITTED.equals(st) || STATUS_IN_REVIEW.equals(st))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "반려할 수 없는 상태입니다.");
        }
        DeployActorApproverRow actor = deployMapper.selectCurrentStageActorApprover(deployRequestId, actorUserId);
        if (actor == null) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "현재 단계 결재자만 반려할 수 있습니다.");
        }
        int updated = deployMapper.updateApproverDecision(actor.approverRowId(), "REJECT", comment.trim());
        if (updated <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 처리된 결재이거나 반려할 수 없습니다.");
        }
        DeployStageApproverStatsRow stats = deployMapper.selectStageApproverStats(actor.stageId());
        if (stats == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "결재 통계를 계산하지 못했습니다.");
        }
        deployMapper.updateStageCountsAndStatus(
                actor.stageId(), stats.approveCnt(), stats.rejectCnt(), STATUS_REJECTED);
        deployMapper.updateDeployRequestAfterDecision(deployRequestId, STATUS_REJECTED, null);
        sendDeployRejectedNotification(
                actorUserId, actorUsername, deployRequestId, locked.requestedBy(), comment.trim());
    }

    private DeployDetailResponse buildDeployDetailResponse(
            DeployDetailHeaderRow header,
            List<DeployDetailItemRow> itemRows,
            List<DeployStageApproverFlatRow> flat,
            String actorUserId) {
        List<DeployDetailItemResponse> items = itemRows.stream()
                .map(DeployService::toItemResponse)
                .toList();

        Map<Integer, List<DeployStageApproverFlatRow>> byStage = new TreeMap<>();
        for (DeployStageApproverFlatRow row : flat) {
            byStage.computeIfAbsent(row.stageNo(), k -> new ArrayList<>()).add(row);
        }
        List<DeployDetailStageResponse> stages = new ArrayList<>();
        for (Map.Entry<Integer, List<DeployStageApproverFlatRow>> e : byStage.entrySet()) {
            List<DeployDetailApproverResponse> approvers = e.getValue().stream()
                    .sorted(Comparator.comparingInt(DeployStageApproverFlatRow::sortOrder)
                            .thenComparingLong(DeployStageApproverFlatRow::approverRowId))
                    .map(r -> new DeployDetailApproverResponse(
                            r.approverRowId(),
                            r.approverUserId(),
                            r.approverUsername(),
                            r.decision(),
                            r.decidedAt(),
                            r.comment()))
                    .toList();
            DeployStageApproverFlatRow first = e.getValue().get(0);
            stages.add(new DeployDetailStageResponse(
                    e.getKey(), first.rule(), first.stageStatus(), approvers));
        }

        String st = normalizeEnum(header.status());
        boolean inProgress = STATUS_SUBMITTED.equals(st) || STATUS_IN_REVIEW.equals(st);
        boolean canCancel = inProgress && Objects.equals(actorUserId, header.requestedBy());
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
                canAct,
                canAct,
                canCancel);
    }

    private static DeployDetailItemResponse toItemResponse(DeployDetailItemRow row) {
        String title = CommonUtil.blankToNull(row.snapshotTitle());
        if (title == null) {
            title = Objects.requireNonNullElse(row.contentTitleFallback(), "");
        }
        String slug = CommonUtil.blankToNull(row.snapshotSlug());
        String siteNodePath = CommonUtil.blankToNull(row.siteNodePath());
        return new DeployDetailItemResponse(row.id(), row.contentId(), row.revisionId(), title, slug, siteNodePath);
    }

    private static boolean isCurrentStagePendingApprover(
            List<DeployStageApproverFlatRow> flat, int currentStageNo, String actorUserId) {
        return flat.stream()
                .filter(r -> r.stageNo() == currentStageNo)
                .filter(r -> Objects.equals(r.approverUserId(), actorUserId))
                .anyMatch(r -> "NONE".equals(normalizeEnum(r.decision())));
    }

    private static boolean isStageApprovedComplete(String rule, DeployStageApproverStatsRow stats) {
        if (stats.rejectCnt() > 0) {
            return false;
        }
        if (RULE_ANY.equals(rule)) {
            return stats.approveCnt() >= 1;
        }
        if (RULE_ALL.equals(rule)) {
            return stats.noneCnt() == 0 && stats.approveCnt() == stats.total();
        }
        return false;
    }

    private void sendDeployNextStageNotification(
            String actorUserId, String actorUsername, long deployRequestId, int nextStageNo) {
        DeployDetailHeaderRow h = deployMapper.selectDeployDetailHeader(deployRequestId);
        if (h == null) {
            return;
        }
        List<DeployDetailItemRow> itemRows =
                Objects.requireNonNullElse(deployMapper.selectDeployDetailItems(deployRequestId), List.of());
        int contentCount = Math.max(1, itemRows.size());
        List<String> receivers =
                Objects.requireNonNullElse(
                        deployMapper.selectStageApproverUserIds(deployRequestId, nextStageNo), List.of());
        if (receivers.isEmpty()) {
            return;
        }
        Map<String, String> baseParams = new LinkedHashMap<>();
        baseParams.put(TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        baseParams.put(KEY_TITLE, deployRequestNotificationTitle(deployRequestId));
        baseParams.put("requestTypeLabel", requestTypeLabelForNotification(h.requestType()));
        baseParams.put("priorityLabel", "URGENT".equals(h.priority()) ? "긴급" : "일반");
        baseParams.put("contentCount", String.valueOf(contentCount));
        baseParams.put(TEMPLATE_PARAM_LINK_LABEL, deployRequestNotificationTitle(deployRequestId));
        baseParams.put("stageNo", String.valueOf(nextStageNo));
        baseParams.put(TEMPLATE_PARAM_REQUEST_MESSAGE, normalizeNotificationMessage(h.message()));
        baseParams.put(TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toApprovers = new NotificationSendRequest();
        toApprovers.setType(TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED);
        toApprovers.setTemplateCode(TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED);
        toApprovers.setTemplateParams(baseParams);
        toApprovers.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toApprovers.setRouteParams(Map.of("id", deployRequestId));
        toApprovers.setReceiverUserIds(receivers);
        toApprovers.setSenderUserId(actorUserId);
        toApprovers.setSenderUsername(actorUsername);
        toApprovers.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }

    private void sendDeployFullyApprovedNotification(
            String actorUserId, String actorUsername, long deployRequestId, String requestedByUserId) {
        String title = deployRequestNotificationTitle(deployRequestId);
        DeployDetailHeaderRow h = deployMapper.selectDeployDetailHeader(deployRequestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(KEY_TITLE, title);
        params.put(TEMPLATE_PARAM_LINK_LABEL, title);
        params.put(
                TEMPLATE_PARAM_REQUEST_MESSAGE,
                normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toRequester = new NotificationSendRequest();
        toRequester.setType(TEMPLATE_APPROVAL_APPROVED);
        toRequester.setTemplateCode(TEMPLATE_APPROVAL_APPROVED);
        toRequester.setTemplateParams(params);
        toRequester.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toRequester.setRouteParams(Map.of("id", deployRequestId));
        toRequester.setReceiverUserIds(List.of(requestedByUserId));
        toRequester.setSenderUserId(actorUserId);
        toRequester.setSenderUsername(actorUsername);
        toRequester.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toRequester);
    }

    private void sendDeployRejectedNotification(
            String actorUserId,
            String actorUsername,
            long deployRequestId,
            String requestedByUserId,
            String reason) {
        String title = deployRequestNotificationTitle(deployRequestId);
        DeployDetailHeaderRow h = deployMapper.selectDeployDetailHeader(deployRequestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(KEY_TITLE, title);
        params.put("reason", reason);
        params.put(TEMPLATE_PARAM_LINK_LABEL, title);
        params.put(
                TEMPLATE_PARAM_REQUEST_MESSAGE,
                normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toRequester = new NotificationSendRequest();
        toRequester.setType(TEMPLATE_APPROVAL_REJECTED);
        toRequester.setTemplateCode(TEMPLATE_APPROVAL_REJECTED);
        toRequester.setTemplateParams(params);
        toRequester.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toRequester.setRouteParams(Map.of("id", deployRequestId));
        toRequester.setReceiverUserIds(List.of(requestedByUserId));
        toRequester.setSenderUserId(actorUserId);
        toRequester.setSenderUsername(actorUsername);
        toRequester.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toRequester);
    }

    private static String normalizeEnum(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.toUpperCase(Locale.ROOT);
    }

    private static String deployRequestNotificationTitle(long deployRequestId) {
        return "발행요청 #" + deployRequestId;
    }

    private String deployRequestContentTitlesSummary(long deployRequestId) {
        List<DeployDetailItemRow> items =
                Objects.requireNonNullElse(deployMapper.selectDeployDetailItems(deployRequestId), List.of());
        if (items.isEmpty()) {
            return "-";
        }
        List<String> titles = items.stream()
                .map(row -> {
                    String snapshot = CommonUtil.blankToNull(row.snapshotTitle());
                    if (snapshot != null) {
                        return snapshot;
                    }
                    String fallback = CommonUtil.blankToNull(row.contentTitleFallback());
                    return fallback != null ? fallback : "(제목 없음)";
                })
                .limit(5)
                .toList();
        if (titles.isEmpty()) {
            return "-";
        }
        String joined = String.join(", ", titles);
        if (items.size() > titles.size()) {
            return joined + String.format(" 외 %d건", items.size() - titles.size());
        }
        return joined;
    }

    private static String normalizeNotificationMessage(String message) {
        String normalized = CommonUtil.blankToNull(message);
        return normalized != null ? normalized : "-";
    }

    /**
     * 알림·메일 템플릿의 {@code requestTypeLabel} 용. 값은 프론트 {@code DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS} 와 동일하게 맞춘다.
     */
    private static String requestTypeLabelForNotification(String requestType) {
        String t = normalizeEnum(requestType);
        return switch (t) {
            case "DEPLOY" -> "즉시 발행";
            case REQUEST_TYPE_SCHEDULE_DEPLOY -> "예약 발행";
            case "CANCEL" -> "발행 취소";
            case REQUEST_TYPE_SCHEDULE_CANCEL -> "예약 취소";
            default -> t.isEmpty() ? "알 수 없음" : t;
        };
    }

    private static String normalizeFilter(String raw) {
        String n = normalizeEnum(raw);
        return n.isEmpty() ? null : n;
    }

    private static String normalizeRequesterQuery(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.isEmpty() ? null : t;
    }

    private static DeployQueueBaseFilterParams buildQueueBaseFilter(DeployQueueListQuery query) {
        return new DeployQueueBaseFilterParams(
                normalizeFilter(query.requestType()),
                normalizeFilter(query.priority()),
                query.requestedFrom(),
                query.requestedTo(),
                normalizeRequesterQuery(query.requesterQuery()),
                normalizeRequesterQuery(query.contentTitleQuery()),
                normalizeRequesterQuery(query.approverNameQuery()),
                normalizeStageNo(query.stageNo()),
                normalizeRequesterQuery(query.requestedByUserId()),
                normalizeRequesterQuery(query.currentApproverUserId()));
    }

    private static Integer normalizeStageNo(Integer stageNo) {
        if (stageNo == null) return null;
        return stageNo <= 0 ? null : stageNo;
    }

    private static String normalizeQueueSortBy(String raw) {
        String t = raw == null ? "" : raw.trim();
        if (t.isEmpty()) {
            return QUEUE_SORT_KEY_REQUESTED_AT;
        }
        return QUEUE_SORT_KEYS.contains(t) ? t : QUEUE_SORT_KEY_REQUESTED_AT;
    }

    /** true = DESC, false = ASC. 기본 DESC. */
    private static boolean normalizeQueueSortDesc(String sortDir) {
        if (sortDir == null || sortDir.isBlank()) {
            return true;
        }
        return !"ASC".equalsIgnoreCase(sortDir.trim());
    }

    private static List<Long> normalizeIds(List<Long> raw) {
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

    private void assertAllContentsExist(List<Long> ids) {
        long found = deployMapper.countContentIds(ids);
        if (found != ids.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않는 콘텐츠가 포함되어 있습니다.");
        }
    }

    private static void validateRequestTypeSchedule(String requestType, OffsetDateTime scheduleAt) {
        boolean isSchedule =
                REQUEST_TYPE_SCHEDULE_DEPLOY.equals(requestType) || REQUEST_TYPE_SCHEDULE_CANCEL.equals(requestType);
        if (isSchedule) {
            if (scheduleAt == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "예약 요청은 예약 시각이 필요합니다.");
            }
            return;
        }
        if (scheduleAt != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "예약이 아닌 요청에는 예약 시각을 지정할 수 없습니다.");
        }
    }

    private void validateCancelTargetsIfNeeded(String requestType, List<Long> contentIds) {
        boolean isCancel = "CANCEL".equals(requestType) || REQUEST_TYPE_SCHEDULE_CANCEL.equals(requestType);
        if (!isCancel) {
            return;
        }
        List<Long> published = Objects.requireNonNullElse(deployMapper.selectPublishedContentIdsAmong(contentIds), List.of());
        if (published.size() != contentIds.size()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 취소 요청은 서비스 상태가 발행(PUBLISHED)인 콘텐츠만 신청할 수 있습니다.");
        }
    }

    private ResolvedApprovalLine resolveUserDefaultApprovalLine(String ownerUserId) {
        List<ApprovalLineStageApproverFlatRow> flat = approvalLineMapper.selectUserDefaultLineFlat(ownerUserId);
        if (flat == null || flat.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 라인이 설정되지 않았습니다.");
        }
        long lineId = flat.get(0).approvalLineId();
        Map<Integer, StageAcc> stageAcc = new LinkedHashMap<>();
        for (ApprovalLineStageApproverFlatRow r : flat) {
            StageAcc acc = stageAcc.computeIfAbsent(r.stageNo(), k -> new StageAcc(r.stageNo(), normalizeEnum(r.rule())));
            if (r.approverUserId() != null && !r.approverUserId().isBlank()) {
                acc.approverUserIds.add(r.approverUserId());
            }
        }
        List<ResolvedStage> stages = stageAcc.values().stream()
                .map(st -> new ResolvedStage(st.stageNo, st.rule, List.copyOf(st.approverUserIds)))
                .toList();
        for (ResolvedStage st : stages) {
            if (st.approverUserIds.isEmpty()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 라인에 결재자가 비어있는 단계가 있습니다.");
            }
        }
        return new ResolvedApprovalLine(lineId, stages);
    }

    private void sendNotificationsOnSubmit(
            String actorUserId,
            String actorUsername,
            long requestId,
            String requestType,
            String priority,
            int contentCount,
            List<ResolvedStage> stages) {
        DeployDetailHeaderRow h = deployMapper.selectDeployDetailHeader(requestId);
        Map<String, String> baseParams = Map.of(
                TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId),
                "requestTypeLabel", requestTypeLabelForNotification(requestType),
                "priorityLabel", "URGENT".equals(priority) ? "긴급" : "일반",
                "contentCount", String.valueOf(contentCount),
                TEMPLATE_PARAM_LINK_LABEL, deployRequestNotificationTitle(requestId),
                KEY_TITLE, deployRequestNotificationTitle(requestId),
                TEMPLATE_PARAM_REQUEST_MESSAGE, normalizeNotificationMessage(h != null ? h.message() : null),
                TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(requestId)
        );

        NotificationSendRequest toRequester = new NotificationSendRequest();
        toRequester.setType(TEMPLATE_DEPLOY_REQUEST_SUBMITTED);
        toRequester.setTemplateCode(TEMPLATE_DEPLOY_REQUEST_SUBMITTED);
        toRequester.setTemplateParams(baseParams);
        toRequester.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toRequester.setRouteParams(Map.of("id", requestId));
        toRequester.setReceiverUserIds(List.of(actorUserId));
        toRequester.setSenderUserId(actorUserId);
        toRequester.setSenderUsername(actorUsername);
        toRequester.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toRequester);

        ResolvedStage first = stages.stream().filter(st -> st.stageNo == 1).findFirst().orElse(null);
        if (first == null || first.approverUserIds.isEmpty()) {
            return;
        }
        Map<String, String> approverParams = new LinkedHashMap<>(baseParams);
        approverParams.put("stageNo", "1");
        NotificationSendRequest toApprovers = new NotificationSendRequest();
        toApprovers.setType(TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED);
        toApprovers.setTemplateCode(TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED);
        toApprovers.setTemplateParams(approverParams);
        toApprovers.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toApprovers.setRouteParams(Map.of("id", requestId));
        toApprovers.setReceiverUserIds(first.approverUserIds);
        toApprovers.setSenderUserId(actorUserId);
        toApprovers.setSenderUsername(actorUsername);
        toApprovers.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }

    private void sendNotificationsOnCancel(
            String actorUserId,
            String actorUsername,
            long requestId,
            List<String> currentStageApproverIds,
            String cancelReason) {
        DeployDetailHeaderRow h = deployMapper.selectDeployDetailHeader(requestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(KEY_TITLE, deployRequestNotificationTitle(requestId));
        params.put(TEMPLATE_PARAM_LINK_LABEL, deployRequestNotificationTitle(requestId));
        params.put(TEMPLATE_PARAM_CANCEL_REASON, cancelReason);
        params.put(
                TEMPLATE_PARAM_REQUEST_MESSAGE,
                normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(requestId));

        NotificationSendRequest toRequester = new NotificationSendRequest();
        toRequester.setType(TEMPLATE_DEPLOY_REQUEST_CANCELLED);
        toRequester.setTemplateCode(TEMPLATE_DEPLOY_REQUEST_CANCELLED);
        toRequester.setTemplateParams(params);
        toRequester.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toRequester.setRouteParams(Map.of("id", requestId));
        toRequester.setReceiverUserIds(List.of(actorUserId));
        toRequester.setSenderUserId(actorUserId);
        toRequester.setSenderUsername(actorUsername);
        toRequester.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toRequester);

        if (currentStageApproverIds == null || currentStageApproverIds.isEmpty()) {
            return;
        }
        NotificationSendRequest toApprovers = new NotificationSendRequest();
        toApprovers.setType(TEMPLATE_DEPLOY_REQUEST_CANCELLED);
        toApprovers.setTemplateCode(TEMPLATE_DEPLOY_REQUEST_CANCELLED);
        toApprovers.setTemplateParams(params);
        toApprovers.setRouteKey(ROUTE_KEY_DEPLOY_REQUEST_DETAIL);
        toApprovers.setRouteParams(Map.of("id", requestId));
        toApprovers.setReceiverUserIds(currentStageApproverIds);
        toApprovers.setSenderUserId(actorUserId);
        toApprovers.setSenderUsername(actorUsername);
        toApprovers.setCreatedBy(actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }

    private record ResolvedApprovalLine(long approvalLineId, List<ResolvedStage> stages) {
    }

    private record ResolvedStage(int stageNo, String rule, List<String> approverUserIds) {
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
