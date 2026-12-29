package com.sunset.cms.author.notification.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.List;
import com.sunset.cms.author.notification.dto.row.NotificationInboxRow;

/**
 * NotificationInboxResponse 레코드.
 *
 * 매퍼 조회 행(NotificationInboxRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record NotificationInboxResponse(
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

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static NotificationInboxResponse from(NotificationInboxRow row) {
        return row == null ? null : new NotificationInboxResponse(row.box(), row.boxDisplayLabel(), row.statusDisplayLabel(), row.id(), row.type(), row.senderUserId(), row.senderUsername(), row.receiverSummary(), row.title(), row.body(), row.routeKey(), row.routeParams(), row.createdAt(), row.deliveredAt(), row.readAt(), row.listNo());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<NotificationInboxResponse> fromList(List<NotificationInboxRow> rows) {
        return rows == null ? List.of() : rows.stream().map(NotificationInboxResponse::from).toList();
    }
}
