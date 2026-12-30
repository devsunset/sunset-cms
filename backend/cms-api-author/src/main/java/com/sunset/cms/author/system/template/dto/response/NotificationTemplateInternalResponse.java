package com.sunset.cms.author.system.template.dto.response;

import java.time.OffsetDateTime;
/**
 * NotificationTemplateInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record NotificationTemplateInternalResponse(
        Long id,
        String templateCode,
        String templateName,
        String titleTpl,
        String bodyTpl,
        String emailTitleTpl,
        String emailBodyTpl,
        String createdBy,
        String updatedBy,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        // 목록 조회 시 SELECT에서 계산한 표시 번호(ROW_NUMBER 등). 단건 조회 시 null.
        Long listNo
) {

    /** listNo만 교체한 사본을 만든다. */
    public NotificationTemplateInternalResponse withListNo(Long newListNo) {
        return new NotificationTemplateInternalResponse(id, templateCode, templateName, titleTpl, bodyTpl, emailTitleTpl, emailBodyTpl, createdBy, updatedBy, createdAt, updatedAt, newListNo);
    }
}
