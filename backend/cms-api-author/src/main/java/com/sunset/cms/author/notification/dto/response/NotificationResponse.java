package com.sunset.cms.author.notification.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.List;
import com.sunset.cms.author.notification.dto.row.NotificationRow;

/**
 * NotificationResponse 레코드.
 *
 * 매퍼 조회 행(NotificationRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record NotificationResponse(
        Long id,
        String type,
        String senderUserId,
        String senderUsername,
        String templateCode,
        String title,
        String body,
        String routeKey,
        Map<String, Object> routeParams,
        OffsetDateTime createdAt,
        String createdBy) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static NotificationResponse from(NotificationRow row) {
        return row == null ? null : new NotificationResponse(row.id(), row.type(), row.senderUserId(), row.senderUsername(), row.templateCode(), row.title(), row.body(), row.routeKey(), row.routeParams(), row.createdAt(), row.createdBy());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<NotificationResponse> fromList(List<NotificationRow> rows) {
        return rows == null ? List.of() : rows.stream().map(NotificationResponse::from).toList();
    }
}
