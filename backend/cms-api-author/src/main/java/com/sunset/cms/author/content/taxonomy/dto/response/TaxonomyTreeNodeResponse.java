package com.sunset.cms.author.content.taxonomy.dto.response;

import java.util.List;
import com.sunset.cms.author.content.taxonomy.dto.row.TaxonomyTreeNodeRow;

/**
 * TaxonomyTreeNodeResponse 레코드.
 *
 * 매퍼 조회 행(TaxonomyTreeNodeRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TaxonomyTreeNodeResponse(
        Long id,
        Long groupId,
        Long parentId,
        String code,
        String name,
        Boolean enabled,
        Integer sortOrder,
        Long childCount) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TaxonomyTreeNodeResponse from(TaxonomyTreeNodeRow row) {
        return row == null ? null : new TaxonomyTreeNodeResponse(row.id(), row.groupId(), row.parentId(), row.code(), row.name(), row.enabled(), row.sortOrder(), row.childCount());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TaxonomyTreeNodeResponse> fromList(List<TaxonomyTreeNodeRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TaxonomyTreeNodeResponse::from).toList();
    }

    public boolean hasChildren() {
        return childCount != null && childCount > 0;
    }
}
