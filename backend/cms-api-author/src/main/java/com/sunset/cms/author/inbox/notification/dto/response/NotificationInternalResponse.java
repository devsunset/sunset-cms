package com.sunset.cms.author.inbox.notification.dto.response;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * NotificationInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record NotificationInternalResponse(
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
}
