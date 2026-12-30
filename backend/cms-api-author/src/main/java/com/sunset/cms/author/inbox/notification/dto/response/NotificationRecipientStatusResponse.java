package com.sunset.cms.author.inbox.notification.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * NotificationRecipientStatusResponse 레코드.
 *
 * 매퍼 조회 행(NotificationRecipientStatusInternalResponse)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record NotificationRecipientStatusResponse(
        String receiverUserId,
        OffsetDateTime readAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static NotificationRecipientStatusResponse from(NotificationRecipientStatusInternalResponse row) {
        return row == null ? null : new NotificationRecipientStatusResponse(row.receiverUserId(), row.readAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<NotificationRecipientStatusResponse> fromList(List<NotificationRecipientStatusInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(NotificationRecipientStatusResponse::from).toList();
    }
}
