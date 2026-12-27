package com.sunset.cms.author.notification.dto.request;

import java.util.List;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

/**
 * NotificationSendRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public final class NotificationSendRequest {
    private String type;
    private String templateCode;
    private Map<String, String> templateParams;
    private String routeKey;
    private Map<String, Object> routeParams;
    private List<String> receiverUserIds;
    private String senderUserId;
    private String senderUsername;
    private String createdBy;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}

