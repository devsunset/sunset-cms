package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.deploy.dto.request.DeployQueueBaseFilterInternalRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployQueueListPagingInternalRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployQueueListInternalRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployQueueScopedFilterInternalRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployListResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployListInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusCountInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSlaCountInternalResponse;
import com.sunset.cms.common.alert.ApprovalSlaPolicy;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.util.CommonUtil;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.time.OffsetDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 발행 요청 큐·내 요청 목록 조회 전용 서비스이다. */
@Service
@RequiredArgsConstructor
public class DeployQueueQueryService {

    private static final int MAX_LIST_PAGE_SIZE = 100;
    private static final String QUEUE_SORT_KEY_REQUESTED_AT = "requestedAt";
    private static final Set<String> QUEUE_SORT_KEYS = Set.of(
            "id", "requestType", "priority", "status", "requestedByUsername",
            "currentStageNo", "itemCount", QUEUE_SORT_KEY_REQUESTED_AT, "scheduleAt");

    private final DeployMapper deployMapper;

    /** 결재 기한(SLA) 기준. worker 알림 발송과 같은 설정 키를 쓴다. */
    @Value("${cms.alert.approval.sla-hours-normal:48}")
    private int slaHoursNormal;

    @Value("${cms.alert.approval.sla-hours-urgent:8}")
    private int slaHoursUrgent;

    @Value("${cms.alert.approval.due-soon-hours:4}")
    private int dueSoonHours;

    @Transactional(readOnly = true)
    public SearchResultResponse<DeployListResponse> listMyRequested(String actorUserId, int page, int size, String status) {
        int p = CommonUtil.normalizePage(page);
        int s = CommonUtil.normalizePageSize(size, MAX_LIST_PAGE_SIZE, 20);
        int offset = p * s;
        List<DeployListInternalResponse> items = Objects.requireNonNullElse(
                deployMapper.selectRequestedList(actorUserId, CommonUtil.blankToNull(status), offset, s),
                List.of());
        long total = deployMapper.countRequestedList(actorUserId, CommonUtil.blankToNull(status));
        return SearchResultResponse.of(total, p, s, toResponses(items));
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<DeployListResponse> searchQueue(DeployQueueListInternalRequest raw) {
        if (raw == null) {
            return SearchResultResponse.of(0L, 0, 20, DeployListResponse.fromList(List.of()));
        }
        int page = CommonUtil.normalizePage(raw.page());
        int size = CommonUtil.normalizePageSize(raw.size(), MAX_LIST_PAGE_SIZE, 20);
        DeployQueueListInternalRequest query = new DeployQueueListInternalRequest(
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
        List<DeployListInternalResponse> items = listQueue(query);
        long total = countQueue(query);
        return SearchResultResponse.of(total, page, size, toResponses(items));
    }

    private List<DeployListInternalResponse> listQueue(DeployQueueListInternalRequest query) {
        int p = CommonUtil.normalizePage(query.page());
        int s = CommonUtil.normalizePageSize(query.size(), MAX_LIST_PAGE_SIZE, 20);
        int offset = p * s;
        String sb = normalizeQueueSortBy(query.sortBy());
        boolean desc = normalizeQueueSortDesc(query.sortDir());
        DeployQueueScopedFilterInternalRequest q = new DeployQueueScopedFilterInternalRequest(
                buildQueueBaseFilter(query),
                normalizeFilter(query.status()));
        DeployQueueListPagingInternalRequest paging = new DeployQueueListPagingInternalRequest(sb, desc, offset, s);
        return Objects.requireNonNullElse(deployMapper.selectQueueList(q, paging), List.of());
    }

    private long countQueue(DeployQueueListInternalRequest query) {
        DeployQueueScopedFilterInternalRequest q = new DeployQueueScopedFilterInternalRequest(
                buildQueueBaseFilter(query),
                normalizeFilter(query.status()));
        return deployMapper.countQueueList(q);
    }

    @Transactional(readOnly = true)
    public DeployQueueSummaryResponse summarizeQueue(DeployQueueListInternalRequest query) {
        DeployQueueScopedFilterInternalRequest q = new DeployQueueScopedFilterInternalRequest(buildQueueBaseFilter(query), null);
        List<DeployStatusCountInternalResponse> rows =
                Objects.requireNonNullElse(deployMapper.selectQueueStatusCounts(q), List.of());
        Map<String, Long> countByStatus = new LinkedHashMap<>();
        long total = 0L;
        for (DeployStatusCountInternalResponse row : rows) {
            if (row.status() != null && !row.status().isBlank()) {
                countByStatus.put(row.status(), row.cnt());
                total += row.cnt();
            }
        }
        DeployQueueSlaCountInternalResponse sla = deployMapper.selectQueueSlaCounts(
                q,
                ApprovalSlaPolicy.sanitizeHours(slaHoursNormal, ApprovalSlaPolicy.DEFAULT_SLA_HOURS_NORMAL),
                ApprovalSlaPolicy.sanitizeHours(slaHoursUrgent, ApprovalSlaPolicy.DEFAULT_SLA_HOURS_URGENT),
                ApprovalSlaPolicy.sanitizeHours(dueSoonHours, ApprovalSlaPolicy.DEFAULT_DUE_SOON_HOURS));
        return new DeployQueueSummaryResponse(
                total, countByStatus,
                sla == null ? 0L : sla.overdueCount(),
                sla == null ? 0L : sla.dueSoonCount());
    }

    /** 목록 행에 결재 기한·SLA 상태를 채워 변환한다. 대기 상태가 아니면 기한 없음(NONE). */
    private List<DeployListResponse> toResponses(List<DeployListInternalResponse> items) {
        OffsetDateTime now = OffsetDateTime.now();
        return items.stream().map(row -> {
            if (!ApprovalSlaPolicy.isPendingStatus(row.status())) {
                return DeployListResponse.from(row);
            }
            OffsetDateTime dueAt = ApprovalSlaPolicy.dueAt(
                    row.currentStageStartedAt(), row.priority(), slaHoursNormal, slaHoursUrgent);
            String slaStatus = ApprovalSlaPolicy.status(
                    now, row.currentStageStartedAt(), row.priority(),
                    slaHoursNormal, slaHoursUrgent, dueSoonHours);
            return DeployListResponse.from(row, dueAt, slaStatus);
        }).toList();
    }

    private static String normalizeEnum(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.toUpperCase(Locale.ROOT);
    }

    private static String normalizeFilter(String raw) {
        String n = normalizeEnum(raw);
        return n.isEmpty() ? null : n;
    }

    private static String normalizeRequesterQuery(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.isEmpty() ? null : t;
    }

    private static DeployQueueBaseFilterInternalRequest buildQueueBaseFilter(DeployQueueListInternalRequest query) {
        return new DeployQueueBaseFilterInternalRequest(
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

}
