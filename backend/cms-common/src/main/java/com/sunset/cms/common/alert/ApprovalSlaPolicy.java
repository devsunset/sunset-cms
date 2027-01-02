package com.sunset.cms.common.alert;

import java.time.Duration;
import java.time.OffsetDateTime;

/**
 * 승인(결재) 기한 SLA 공통 정책. worker 알림 발송과 author 결재 큐 표시가 같은 기준을 쓴다.
 *
 * <p>기한은 현재 결재 단계가 시작된 시각({@code stageStartedAt})에 우선순위별 허용 시간을 더한 값이다.
 * 설정 키는 양쪽 모두 {@code cms.alert.approval.sla-hours-normal}(기본 48),
 * {@code cms.alert.approval.sla-hours-urgent}(기본 8),
 * {@code cms.alert.approval.due-soon-hours}(기본 4)이며, 임박 구간은 허용 시간의 절반을 넘지 않는다.</p>
 */
public final class ApprovalSlaPolicy {

    public static final int DEFAULT_SLA_HOURS_NORMAL = 48;
    public static final int DEFAULT_SLA_HOURS_URGENT = 8;
    public static final int DEFAULT_DUE_SOON_HOURS = 4;

    public static final String STATUS_OK = "OK";
    public static final String STATUS_DUE_SOON = "DUE_SOON";
    public static final String STATUS_OVERDUE = "OVERDUE";
    /** 결재 대기 상태가 아니어서 기한 개념이 없는 경우. */
    public static final String STATUS_NONE = "NONE";

    private ApprovalSlaPolicy() {
    }

    /** 설정값이 비정상이면(0 이하) 기본값으로 되돌린다. */
    public static int sanitizeHours(int configured, int defaultHours) {
        return configured > 0 ? configured : defaultHours;
    }

    /** 우선순위별 허용 시간(시간). URGENT가 아니면 일반 기준을 쓴다. */
    public static int slaHours(String priority, int normalHours, int urgentHours) {
        int normal = sanitizeHours(normalHours, DEFAULT_SLA_HOURS_NORMAL);
        int urgent = sanitizeHours(urgentHours, DEFAULT_SLA_HOURS_URGENT);
        return "URGENT".equals(priority) ? urgent : normal;
    }

    /** 결재 기한 시각. 단계 시작 시각이 없으면 null. */
    public static OffsetDateTime dueAt(
            OffsetDateTime stageStartedAt, String priority, int normalHours, int urgentHours) {
        if (stageStartedAt == null) {
            return null;
        }
        return stageStartedAt.plusHours(slaHours(priority, normalHours, urgentHours));
    }

    /**
     * 기한 상태 판정. 남은 시간이 임박 구간(설정값과 허용 시간 절반 중 작은 쪽) 이하이면 DUE_SOON,
     * 기한을 지났으면 OVERDUE, 그 외 OK.
     */
    public static String status(
            OffsetDateTime now,
            OffsetDateTime stageStartedAt,
            String priority,
            int normalHours,
            int urgentHours,
            int dueSoonHours) {
        OffsetDateTime due = dueAt(stageStartedAt, priority, normalHours, urgentHours);
        if (now == null || due == null) {
            return STATUS_NONE;
        }
        if (!now.isBefore(due)) {
            return STATUS_OVERDUE;
        }
        int allowed = slaHours(priority, normalHours, urgentHours);
        int window = Math.min(
                sanitizeHours(dueSoonHours, DEFAULT_DUE_SOON_HOURS),
                Math.max(1, allowed / 2));
        Duration remaining = Duration.between(now, due);
        return remaining.compareTo(Duration.ofHours(window)) <= 0 ? STATUS_DUE_SOON : STATUS_OK;
    }

    /** 결재 대기 상태(SUBMITTED/IN_REVIEW)인지 여부. */
    public static boolean isPendingStatus(String status) {
        return "SUBMITTED".equals(status) || "IN_REVIEW".equals(status);
    }
}
