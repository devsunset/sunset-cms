package com.sunset.cms.author.system.template.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.system.template.dto.row.NotificationTemplateRow;

/**
 * NotificationTemplateResponse 레코드.
 *
 * 매퍼 조회 행(NotificationTemplateRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record NotificationTemplateResponse(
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
        Long listNo) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static NotificationTemplateResponse from(NotificationTemplateRow row) {
        return row == null ? null : new NotificationTemplateResponse(row.id(), row.templateCode(), row.templateName(), row.titleTpl(), row.bodyTpl(), row.emailTitleTpl(), row.emailBodyTpl(), row.createdBy(), row.updatedBy(), row.createdAt(), row.updatedAt(), row.listNo());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<NotificationTemplateResponse> fromList(List<NotificationTemplateRow> rows) {
        return rows == null ? List.of() : rows.stream().map(NotificationTemplateResponse::from).toList();
    }
}
