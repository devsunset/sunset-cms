package com.sunset.cms.author.site.popup.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.popup.dto.row.PopupRow;

/**
 * PopupResponse 레코드.
 *
 * 매퍼 조회 행(PopupRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record PopupResponse(
        Long id,
        String title,
        String channel,
        String targetPath,
        String contentType,
        String bodyHtml,
        String imageUrl,
        String linkUrl,
        Boolean openInNewWindow,
        Boolean hideForDay,
        String dismissPolicy,
        Integer dismissDays,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Integer priority,
        Boolean active,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static PopupResponse from(PopupRow row) {
        return row == null ? null : new PopupResponse(row.id(), row.title(), row.channel(), row.targetPath(), row.contentType(), row.bodyHtml(), row.imageUrl(), row.linkUrl(), row.openInNewWindow(), row.hideForDay(), row.dismissPolicy(), row.dismissDays(), row.exposeFrom(), row.exposeTo(), row.priority(), row.active(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<PopupResponse> fromList(List<PopupRow> rows) {
        return rows == null ? List.of() : rows.stream().map(PopupResponse::from).toList();
    }
}
