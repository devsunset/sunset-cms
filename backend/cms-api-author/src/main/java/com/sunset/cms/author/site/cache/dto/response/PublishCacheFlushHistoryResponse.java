package com.sunset.cms.author.site.cache.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.cache.dto.row.PublishCacheFlushHistoryRow;

/**
 * PublishCacheFlushHistoryResponse 레코드.
 *
 * 매퍼 조회 행(PublishCacheFlushHistoryRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record PublishCacheFlushHistoryResponse(
        Long id,
        String scope,
        String reason,
        Boolean success,
        Long deletedKeys,
        Long elapsedMs,
        Boolean redisEnabled,
        String requestedBy,
        String errorMessage,
        OffsetDateTime createdAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static PublishCacheFlushHistoryResponse from(PublishCacheFlushHistoryRow row) {
        return row == null ? null : new PublishCacheFlushHistoryResponse(row.id(), row.scope(), row.reason(), row.success(), row.deletedKeys(), row.elapsedMs(), row.redisEnabled(), row.requestedBy(), row.errorMessage(), row.createdAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<PublishCacheFlushHistoryResponse> fromList(List<PublishCacheFlushHistoryRow> rows) {
        return rows == null ? List.of() : rows.stream().map(PublishCacheFlushHistoryResponse::from).toList();
    }
}
