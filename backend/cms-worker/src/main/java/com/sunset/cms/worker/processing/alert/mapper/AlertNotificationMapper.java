package com.sunset.cms.worker.processing.alert.mapper;

import com.sunset.cms.worker.processing.alert.dto.response.AlertRecipientEmailInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.AlertTemplateInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.ExpiringContentInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.PendingApprovalInternalResponse;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 만료·승인 SLA 알림 데이터 접근 계약. */
@Mapper
public interface AlertNotificationMapper {

    /** 만료 임박 발행 콘텐츠(지금부터 maxLeadDays 이내 만료, 만료 임박순). */
    List<ExpiringContentInternalResponse> selectExpiringContents(
            @Param("maxLeadDays") int maxLeadDays, @Param("limit") int limit);

    /**
     * 최근 만료된 콘텐츠. 발행 상태로 만료 시각이 지났거나, 만료로 보관 전환(EXPIRE 이력)된 건 중
     * 만료 시각이 lookbackDays 이내인 것만 본다(기능 도입 전 옛 만료 건 일괄 발송 방지).
     */
    List<ExpiringContentInternalResponse> selectExpiredContents(
            @Param("lookbackDays") int lookbackDays, @Param("limit") int limit);

    /** 결재 대기 신청(현재 단계 시작 시각 포함, 오래된 순). */
    List<PendingApprovalInternalResponse> selectPendingApprovals(@Param("limit") int limit);

    /** 만료 알림 수신자: 작성자 + CONTENT:PUBLISH 권한 보유 활성 사용자. */
    List<String> selectExpiryRecipientIds(@Param("authorId") String authorId);

    /** 현재 단계에서 아직 결정하지 않은 결재자(활성 계정만). */
    List<String> selectPendingApproverIds(
            @Param("requestId") long requestId, @Param("stageNo") int stageNo);

    AlertTemplateInternalResponse selectTemplateByCode(@Param("templateCode") String templateCode);

    /** 중복 방지 원장 선점. 이미 발송된 키면 0. */
    int claimDispatch(@Param("alertKey") String alertKey, @Param("alertType") String alertType);

    void linkDispatchNotification(
            @Param("alertKey") String alertKey, @Param("notificationId") long notificationId);

    Long insertNotification(
            @Param("type") String type,
            @Param("templateCode") String templateCode,
            @Param("title") String title,
            @Param("body") String body,
            @Param("routeKey") String routeKey,
            @Param("routeParams") Map<String, Object> routeParams);

    void insertRecipients(
            @Param("notificationId") long notificationId,
            @Param("receiverUserIds") List<String> receiverUserIds);

    List<AlertRecipientEmailInternalResponse> selectEmailsByUserIds(
            @Param("userIds") List<String> userIds);

    void insertDeliveryLog(
            @Param("notificationId") long notificationId,
            @Param("channel") String channel,
            @Param("status") String status,
            @Param("errorMessage") String errorMessage);
}
