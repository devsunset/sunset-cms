package com.sunset.cms.common.dto.response;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.List;
import com.sunset.cms.common.dto.row.ContentRevisionRow;

/**
 * ContentRevisionResponse 레코드.
 *
 * 매퍼 조회 행(ContentRevisionRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record ContentRevisionResponse(
        Long id,
        Long contentId,
        String title,
        String slug,
        Map<String, Object> metadata,
        Long contentTypeId,
        String workflowStatus,
        Integer version,
        LocalDateTime scheduledPublishAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime expiresAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static ContentRevisionResponse from(ContentRevisionRow row) {
        return row == null ? null : new ContentRevisionResponse(row.id(), row.contentId(), row.title(), row.slug(), row.metadata(), row.contentTypeId(), row.workflowStatus(), row.version(), row.scheduledPublishAt(), row.createdAt(), row.updatedAt(), row.expiresAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<ContentRevisionResponse> fromList(List<ContentRevisionRow> rows) {
        return rows == null ? List.of() : rows.stream().map(ContentRevisionResponse::from).toList();
    }
}
