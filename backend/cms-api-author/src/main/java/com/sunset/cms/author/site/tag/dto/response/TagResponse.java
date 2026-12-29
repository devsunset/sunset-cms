package com.sunset.cms.author.site.tag.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.tag.dto.row.TagRow;

/**
 * TagResponse 레코드.
 *
 * 매퍼 조회 행(TagRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TagResponse(
        Long id,
        String keyword,
        String displayLabel,
        String normalizedKeyword,
        Boolean active,
        Boolean excluded,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TagResponse from(TagRow row) {
        return row == null ? null : new TagResponse(row.id(), row.keyword(), row.displayLabel(), row.normalizedKeyword(), row.active(), row.excluded(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TagResponse> fromList(List<TagRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TagResponse::from).toList();
    }
}
