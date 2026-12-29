package com.sunset.cms.author.content.taxonomy.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.content.taxonomy.dto.row.TaxonomyNodeRow;

/**
 * TaxonomyNodeResponse 레코드.
 *
 * 매퍼 조회 행(TaxonomyNodeRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TaxonomyNodeResponse(
        Long id,
        Long groupId,
        String code,
        String name,
        Long parentId,
        Integer sortOrder,
        String description,
        Boolean enabled,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        Long childCount) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TaxonomyNodeResponse from(TaxonomyNodeRow row) {
        return row == null ? null : new TaxonomyNodeResponse(row.id(), row.groupId(), row.code(), row.name(), row.parentId(), row.sortOrder(), row.description(), row.enabled(), row.createdAt(), row.updatedAt(), row.childCount());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TaxonomyNodeResponse> fromList(List<TaxonomyNodeRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TaxonomyNodeResponse::from).toList();
    }
}
