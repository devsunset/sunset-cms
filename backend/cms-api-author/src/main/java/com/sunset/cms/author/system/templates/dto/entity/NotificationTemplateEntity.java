package com.sunset.cms.author.system.templates.dto.entity;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * NotificationTemplateEntity 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class NotificationTemplateEntity {
    private Long id;
    private String templateCode;
    private String templateName;
    private String titleTpl;
    private String bodyTpl;
    /** 메일 제목 템플릿. null/비면 인앱 제목 렌더 결과로 메일 제목 발송 */
    private String emailTitleTpl;
    /** 메일 본문 템플릿. null/비면 인앱 본문 렌더 결과로 메일 본문 발송 */
    private String emailBodyTpl;
    private String createdBy;
    private String updatedBy;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    /** 목록 조회 시 SELECT에서 계산한 표시 번호(ROW_NUMBER 등). 단건 조회 시 null. */
    private Long listNo;
}
