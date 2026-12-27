package com.sunset.cms.author.notification.dto.row;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;
/**
 * NotificationRecipientStatusRow 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

@Getter
@Setter
public class NotificationRecipientStatusRow {
    private String receiverUserId;
    private OffsetDateTime readAt;

    

    

    

    
}

