package com.sunset.cms.author.notification.dto.entity;

import java.time.OffsetDateTime;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

/**
 * NotificationEntity 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class NotificationEntity {
    private Long id;
    private String type;
    private String senderUserId;
    private String senderUsername;
    private String templateCode;
    private String title;
    private String body;
    private String routeKey;
    private Map<String, Object> routeParams;
    private OffsetDateTime createdAt;
    private String createdBy;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}

