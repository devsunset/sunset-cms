package com.sunset.cms.author.notification.dto.row;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * NotificationInboxRow 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record NotificationInboxRow(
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
    public NotificationInboxRow withListNo(Long newListNo) {
        return new NotificationInboxRow(box, boxDisplayLabel, statusDisplayLabel, id, type, senderUserId, senderUsername, receiverSummary, title, body, routeKey, routeParams, createdAt, deliveredAt, readAt, newListNo);
    }
}
