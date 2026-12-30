package com.sunset.cms.author.inbox.notification.dto.request;

import java.util.List;
import java.util.Map;

/**
 * NotificationSendRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record NotificationSendRequest(
        String type,
        String templateCode,
        Map<String, String> templateParams,
        String routeKey,
        Map<String, Object> routeParams,
        List<String> receiverUserIds,
        String senderUserId,
        String senderUsername,
        String createdBy) {
}
