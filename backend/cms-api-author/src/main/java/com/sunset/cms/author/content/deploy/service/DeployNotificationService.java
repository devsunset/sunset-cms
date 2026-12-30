package com.sunset.cms.author.content.deploy.service;

import com.sunset.cms.author.content.deploy.dto.response.DeployDetailHeaderInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailItemInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import com.sunset.cms.common.util.CommonUtil;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.content.deploy.service.support.DeploySupport;

/**
 * 배포 요청 제출·승인·반려·취소 알림 발송.
 */
@Service
@RequiredArgsConstructor
public class DeployNotificationService {

    private final DeployMapper deployMapper;
    private final NotificationFacade notificationFacade;

    public void sendDeployNextStageNotification(
            String actorUserId, String actorUsername, long deployRequestId, int nextStageNo) {
        DeployDetailHeaderInternalResponse h = deployMapper.selectDeployDetailHeader(deployRequestId);
        if (h == null) {
            return;
        }
        List<DeployDetailItemInternalResponse> itemRows =
                Objects.requireNonNullElse(deployMapper.selectDeployDetailItems(deployRequestId), List.of());
        int contentCount = Math.max(1, itemRows.size());
        List<String> receivers =
                Objects.requireNonNullElse(
                        deployMapper.selectStageApproverUserIds(deployRequestId, nextStageNo), List.of());
        if (receivers.isEmpty()) {
            return;
        }
        Map<String, String> baseParams = new LinkedHashMap<>();
        baseParams.put(DeploySupport.TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        baseParams.put(DeploySupport.KEY_TITLE, DeploySupport.deployRequestNotificationTitle(deployRequestId));
        baseParams.put("requestTypeLabel", DeploySupport.requestTypeLabelForNotification(h.requestType()));
        baseParams.put("priorityLabel", "URGENT".equals(h.priority()) ? "긴급" : "일반");
        baseParams.put("contentCount", String.valueOf(contentCount));
        baseParams.put(DeploySupport.TEMPLATE_PARAM_LINK_LABEL, DeploySupport.deployRequestNotificationTitle(deployRequestId));
        baseParams.put("stageNo", String.valueOf(nextStageNo));
        baseParams.put(DeploySupport.TEMPLATE_PARAM_REQUEST_MESSAGE, DeploySupport.normalizeNotificationMessage(h.message()));
        baseParams.put(DeploySupport.TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toApprovers = new NotificationSendRequest(
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED,
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED,
                baseParams,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", deployRequestId),
                receivers,
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }

    public void sendDeployFullyApprovedNotification(
            String actorUserId, String actorUsername, long deployRequestId, String requestedByUserId) {
        String title = DeploySupport.deployRequestNotificationTitle(deployRequestId);
        DeployDetailHeaderInternalResponse h = deployMapper.selectDeployDetailHeader(deployRequestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(DeploySupport.TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(DeploySupport.KEY_TITLE, title);
        params.put(DeploySupport.TEMPLATE_PARAM_LINK_LABEL, title);
        params.put(
                DeploySupport.TEMPLATE_PARAM_REQUEST_MESSAGE,
                DeploySupport.normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(DeploySupport.TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toRequester = new NotificationSendRequest(
                DeploySupport.TEMPLATE_APPROVAL_APPROVED,
                DeploySupport.TEMPLATE_APPROVAL_APPROVED,
                params,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", deployRequestId),
                List.of(requestedByUserId),
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toRequester);
    }

    public void sendDeployRejectedNotification(
            String actorUserId,
            String actorUsername,
            long deployRequestId,
            String requestedByUserId,
            String reason) {
        String title = DeploySupport.deployRequestNotificationTitle(deployRequestId);
        DeployDetailHeaderInternalResponse h = deployMapper.selectDeployDetailHeader(deployRequestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(DeploySupport.TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(DeploySupport.KEY_TITLE, title);
        params.put("reason", reason);
        params.put(DeploySupport.TEMPLATE_PARAM_LINK_LABEL, title);
        params.put(
                DeploySupport.TEMPLATE_PARAM_REQUEST_MESSAGE,
                DeploySupport.normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(DeploySupport.TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(deployRequestId));

        NotificationSendRequest toRequester = new NotificationSendRequest(
                DeploySupport.TEMPLATE_APPROVAL_REJECTED,
                DeploySupport.TEMPLATE_APPROVAL_REJECTED,
                params,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", deployRequestId),
                List.of(requestedByUserId),
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toRequester);
    }

    private String deployRequestContentTitlesSummary(long deployRequestId) {
        List<DeployDetailItemInternalResponse> items =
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

    public void sendNotificationsOnSubmit(
            String actorUserId,
            String actorUsername,
            long requestId,
            String requestType,
            String priority,
            int contentCount,
            List<DeploySupport.ResolvedStage> stages) {
        DeployDetailHeaderInternalResponse h = deployMapper.selectDeployDetailHeader(requestId);
        Map<String, String> baseParams = Map.of(
                DeploySupport.TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId),
                "requestTypeLabel", DeploySupport.requestTypeLabelForNotification(requestType),
                "priorityLabel", "URGENT".equals(priority) ? "긴급" : "일반",
                "contentCount", String.valueOf(contentCount),
                DeploySupport.TEMPLATE_PARAM_LINK_LABEL, DeploySupport.deployRequestNotificationTitle(requestId),
                DeploySupport.KEY_TITLE, DeploySupport.deployRequestNotificationTitle(requestId),
                DeploySupport.TEMPLATE_PARAM_REQUEST_MESSAGE, DeploySupport.normalizeNotificationMessage(h != null ? h.message() : null),
                DeploySupport.TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(requestId)
        );

        NotificationSendRequest toRequester = new NotificationSendRequest(
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_SUBMITTED,
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_SUBMITTED,
                baseParams,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", requestId),
                List.of(actorUserId),
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toRequester);

        DeploySupport.ResolvedStage first = stages.stream().filter(st -> st.stageNo() == 1).findFirst().orElse(null);
        if (first == null || first.approverUserIds().isEmpty()) {
            return;
        }
        Map<String, String> approverParams = new LinkedHashMap<>(baseParams);
        approverParams.put("stageNo", "1");
        NotificationSendRequest toApprovers = new NotificationSendRequest(
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED,
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_ACTION_REQUIRED,
                approverParams,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", requestId),
                first.approverUserIds(),
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }

    public void sendNotificationsOnCancel(
            String actorUserId,
            String actorUsername,
            long requestId,
            List<String> currentStageApproverIds,
            String cancelReason) {
        DeployDetailHeaderInternalResponse h = deployMapper.selectDeployDetailHeader(requestId);
        Map<String, String> params = new LinkedHashMap<>();
        params.put(DeploySupport.TEMPLATE_PARAM_SENDER, Objects.requireNonNullElse(actorUsername, actorUserId));
        params.put(DeploySupport.KEY_TITLE, DeploySupport.deployRequestNotificationTitle(requestId));
        params.put(DeploySupport.TEMPLATE_PARAM_LINK_LABEL, DeploySupport.deployRequestNotificationTitle(requestId));
        params.put(DeploySupport.TEMPLATE_PARAM_CANCEL_REASON, cancelReason);
        params.put(
                DeploySupport.TEMPLATE_PARAM_REQUEST_MESSAGE,
                DeploySupport.normalizeNotificationMessage(h != null ? h.message() : null));
        params.put(DeploySupport.TEMPLATE_PARAM_CONTENT_TITLES, deployRequestContentTitlesSummary(requestId));

        NotificationSendRequest toRequester = new NotificationSendRequest(
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_CANCELLED,
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_CANCELLED,
                params,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", requestId),
                List.of(actorUserId),
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toRequester);

        if (currentStageApproverIds == null || currentStageApproverIds.isEmpty()) {
            return;
        }
        NotificationSendRequest toApprovers = new NotificationSendRequest(
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_CANCELLED,
                DeploySupport.TEMPLATE_DEPLOY_REQUEST_CANCELLED,
                params,
                DeploySupport.ROUTE_KEY_DEPLOY_REQUEST_DETAIL,
                Map.of("id", requestId),
                currentStageApproverIds,
                actorUserId,
                actorUsername,
                actorUserId);
        notificationFacade.sendInApp(toApprovers);
    }
}
