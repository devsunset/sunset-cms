package com.sunset.cms.author.inbox.notification.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * NotificationInboxInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record NotificationInboxInternalResponse(
        String box,
        String boxDisplayLabel,
        String statusDisplayLabel,
        Long id,
        String type,
        String senderUserId,
        String senderUsername,
        String receiverSummary,
        String title,
        String body,
        String routeKey,
        Map<String, Object> routeParams,
        OffsetDateTime createdAt,
        OffsetDateTime deliveredAt,
        OffsetDateTime readAt,
        Long listNo) {

    /** listNo만 교체한 사본을 만든다. */
    public NotificationInboxInternalResponse withListNo(Long newListNo) {
        return new NotificationInboxInternalResponse(box, boxDisplayLabel, statusDisplayLabel, id, type, senderUserId, senderUsername, receiverSummary, title, body, routeKey, routeParams, createdAt, deliveredAt, readAt, newListNo);
    }
}
