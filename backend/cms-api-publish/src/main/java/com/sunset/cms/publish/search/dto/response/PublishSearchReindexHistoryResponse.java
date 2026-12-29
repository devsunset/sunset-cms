package com.sunset.cms.publish.search.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.publish.search.dto.row.PublishSearchReindexHistoryRow;

/**
 * PublishSearchReindexHistoryResponse 레코드.
 *
 * 매퍼 조회 행(PublishSearchReindexHistoryRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record PublishSearchReindexHistoryResponse(
        Long id,
        Boolean recreateIndex,
        Boolean success,
        Long totalPublished,
        Long indexedCount,
        Long failedCount,
        Long elapsedMs,
        String requestedBy,
        String errorMessage,
        OffsetDateTime createdAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static PublishSearchReindexHistoryResponse from(PublishSearchReindexHistoryRow row) {
        return row == null ? null : new PublishSearchReindexHistoryResponse(row.id(), row.recreateIndex(), row.success(), row.totalPublished(), row.indexedCount(), row.failedCount(), row.elapsedMs(), row.requestedBy(), row.errorMessage(), row.createdAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<PublishSearchReindexHistoryResponse> fromList(List<PublishSearchReindexHistoryRow> rows) {
        return rows == null ? List.of() : rows.stream().map(PublishSearchReindexHistoryResponse::from).toList();
    }
}
