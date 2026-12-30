package com.sunset.cms.author.inbox.notification.dto.request;

import java.time.OffsetDateTime;

/**
 * NotificationInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record NotificationInternalRequest(
        String receiverUserId,
        String senderUserId,
        Boolean unreadOnly,
        String type,
        String templateCode,
        String counterpartyName,
        String readStatus,
        OffsetDateTime from,
        OffsetDateTime to,
        Integer offset,
        Integer limit) {

    /** offset/limit만 교체한 사본을 만든다. */
    public NotificationInternalRequest withPaging(Integer newOffset, Integer newLimit) {
        return new NotificationInternalRequest(receiverUserId, senderUserId, unreadOnly, type, templateCode, counterpartyName, readStatus, from, to, newOffset, newLimit);
    }
}
