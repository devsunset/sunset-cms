package com.sunset.cms.author.notification.dto.row;

import java.time.OffsetDateTime;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

/**
 * NotificationInboxRow 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class NotificationInboxRow {
    /** RECEIVED | SENT */
    private String box;
    /** SQL에서 계산한 구분 표시(수신/발신). 추후 공통코드 조인 대비. */
    private String boxDisplayLabel;
    /** SQL에서 계산한 상태 표시(수신: 미확인/확인, 발신함: 발신). */
    private String statusDisplayLabel;
    private Long id;
    private String type;
    private String senderUserId;
    private String senderUsername;
    /** 수신자 표시(수신: 해당 사용자 표시명/로그인명, 발신: 수신자 목록 문자열). */
    private String receiverSummary;
    private String title;
    private String body;
    private String routeKey;
    private Map<String, Object> routeParams;
    private OffsetDateTime createdAt;
    private OffsetDateTime deliveredAt;
    private OffsetDateTime readAt;

    /** 목록 조회 시 SELECT에서 계산한 표시 번호(ROW_NUMBER 등). DB 컬럼 아님. */
    private Long listNo;
}
