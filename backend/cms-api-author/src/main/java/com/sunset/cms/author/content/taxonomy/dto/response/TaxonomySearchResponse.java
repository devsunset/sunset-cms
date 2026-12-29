package com.sunset.cms.author.content.taxonomy.dto.response;

import java.util.List;
import com.sunset.cms.author.content.taxonomy.dto.row.TaxonomySearchRow;

/**
 * TaxonomySearchResponse 레코드.
 *
 * 매퍼 조회 행(TaxonomySearchRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TaxonomySearchResponse(
        long id,
        long groupId,
        Long parentId,
        String code,
        String name,
        Integer sortOrder,
        String description,
        boolean enabled,
        long childCount,
        String pathText,
        String pathIdsCsv) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TaxonomySearchResponse from(TaxonomySearchRow row) {
        return row == null ? null : new TaxonomySearchResponse(row.id(), row.groupId(), row.parentId(), row.code(), row.name(), row.sortOrder(), row.description(), row.enabled(), row.childCount(), row.pathText(), row.pathIdsCsv());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TaxonomySearchResponse> fromList(List<TaxonomySearchRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TaxonomySearchResponse::from).toList();
    }
}
