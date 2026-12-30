package com.sunset.cms.author.content.deploy.service.support;

import com.sunset.cms.common.util.CommonUtil;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * DeploySupport — 공유 상수와 무상태 헬퍼.
 */
public final class DeploySupport {

    private DeploySupport() {
    }

    public static final int MAX_LIST_PAGE_SIZE = 100;

    public static final String TEMPLATE_DEPLOY_REQUEST_SUBMITTED = "DEPLOY_REQUEST_SUBMITTED";

    public static final String TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED = "DEPLOY_REQUEST_ACTION_REQUIRED";

    public static final String TEMPLATE_DEPLOY_REQUEST_CANCELLED = "DEPLOY_REQUEST_CANCELLED";

    public static final String TEMPLATE_APPROVAL_REJECTED = "APPROVAL_REJECTED";

    public static final String TEMPLATE_APPROVAL_APPROVED = "APPROVAL_APPROVED";

    public static final String ROUTE_KEY_DEPLOY_REQUEST_DETAIL = "DEPLOY_REQUEST_DETAIL";

    public static final String STATUS_SUBMITTED = "SUBMITTED";

    public static final String STATUS_IN_REVIEW = "IN_REVIEW";

    public static final String STATUS_APPROVED = "APPROVED";

    public static final String STATUS_REJECTED = "REJECTED";

    public static final String STATUS_PENDING = "PENDING";

    /** 알림 템플릿 파라미터 키(중복 문자열 제거). */
    public static final String TEMPLATE_PARAM_SENDER = "sender";

    public static final String TEMPLATE_PARAM_LINK_LABEL = "linkLabel";

    public static final String TEMPLATE_PARAM_CANCEL_REASON = "cancelReason";

    public static final String TEMPLATE_PARAM_REQUEST_MESSAGE = "requestMessage";

    public static final String TEMPLATE_PARAM_CONTENT_TITLES = "contentTitles";

    /** 스냅샷 JSON·알림 템플릿 파라미터 공통 키(S1192). */
    public static final String KEY_TITLE = "title";

    public static final String KEY_SLUG = "slug";

    public static final String RULE_ANY = "ANY";

    public static final String RULE_ALL = "ALL";

    public static final String QUEUE_SORT_KEY_REQUESTED_AT = "requestedAt";

    public static final String REQUEST_TYPE_SCHEDULE_DEPLOY = "SCHEDULE_DEPLOY";

    public static final String REQUEST_TYPE_SCHEDULE_CANCEL = "SCHEDULE_CANCEL";

    /** 발행(Deploy) 큐 목록 정렬 키(프론트 sortBy와 동일). */
    public static final Set<String> QUEUE_SORT_KEYS = Set.of(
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

    public static String normalizeEnum(String raw) {
        String t = raw == null ? "" : raw.trim();
        return t.toUpperCase(Locale.ROOT);
    }

    public static String deployRequestNotificationTitle(long deployRequestId) {
        return "발행요청 #" + deployRequestId;
    }

    public static String normalizeNotificationMessage(String message) {
        String normalized = CommonUtil.blankToNull(message);
        return normalized != null ? normalized : "-";
    }

    /**
     * 알림·메일 템플릿의 {@code requestTypeLabel} 용. 값은 프론트 {@code DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS} 와 동일하게 맞춘다.
     */
    public static String requestTypeLabelForNotification(String requestType) {
        String t = normalizeEnum(requestType);
        return switch (t) {
            case "DEPLOY" -> "즉시 발행";
            case REQUEST_TYPE_SCHEDULE_DEPLOY -> "예약 발행";
            case "CANCEL" -> "발행 취소";
            case REQUEST_TYPE_SCHEDULE_CANCEL -> "예약 취소";
            default -> t.isEmpty() ? "알 수 없음" : t;
        };
    }

    /** 결재 라인 해석 결과. */
    public record ResolvedApprovalLine(long approvalLineId, List<ResolvedStage> stages) {
    }

    /** 결재 단계 해석 결과. */
    public record ResolvedStage(int stageNo, String rule, List<String> approverUserIds) {
    }
}
