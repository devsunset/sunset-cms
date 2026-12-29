package com.sunset.cms.author.site.search.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.search.dto.row.SearchReindexHistoryRow;

/**
 * SearchReindexHistoryResponse 레코드.
 *
 * 매퍼 조회 행(SearchReindexHistoryRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record SearchReindexHistoryResponse(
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
    public static SearchReindexHistoryResponse from(SearchReindexHistoryRow row) {
        return row == null ? null : new SearchReindexHistoryResponse(row.id(), row.recreateIndex(), row.success(), row.totalPublished(), row.indexedCount(), row.failedCount(), row.elapsedMs(), row.requestedBy(), row.errorMessage(), row.createdAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<SearchReindexHistoryResponse> fromList(List<SearchReindexHistoryRow> rows) {
        return rows == null ? List.of() : rows.stream().map(SearchReindexHistoryResponse::from).toList();
    }
}
