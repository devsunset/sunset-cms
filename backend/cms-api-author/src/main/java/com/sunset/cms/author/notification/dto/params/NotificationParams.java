package com.sunset.cms.author.notification.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * NotificationParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public final class NotificationParams {
    private String receiverUserId;
    private String senderUserId;
    private Boolean unreadOnly;
    private String type;
    private String templateCode;
    /**
     * 구분(box)에 따라 의미가 달라진다.
     * - 수신함(RECEIVED): 발신자명(sender_username) 부분 일치
     * - 발신함(SENT): 수신자명(cms_user.username/userid) 부분 일치
     */
    private String counterpartyName;
    /** 수신함 전용: UNREAD | READ (null이면 전체). */
    private String readStatus;
    private OffsetDateTime from;
    private OffsetDateTime to;
    private Integer offset;
    private Integer limit;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}

