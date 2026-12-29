package com.sunset.cms.author.content.taxonomy.dto.response;

import java.util.List;
import com.sunset.cms.author.content.taxonomy.dto.row.TaxonomyNodeDeleteCheckRow;

/**
 * TaxonomyNodeDeleteCheckResponse 레코드.
 *
 * 매퍼 조회 행(TaxonomyNodeDeleteCheckRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TaxonomyNodeDeleteCheckResponse(
        long id,
        long groupId,
        long childCount,
        long mappingCount,
        boolean canHardDelete) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TaxonomyNodeDeleteCheckResponse from(TaxonomyNodeDeleteCheckRow row) {
        return row == null ? null : new TaxonomyNodeDeleteCheckResponse(row.id(), row.groupId(), row.childCount(), row.mappingCount(), row.canHardDelete());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TaxonomyNodeDeleteCheckResponse> fromList(List<TaxonomyNodeDeleteCheckRow> rows) {
        return rows == null ? List.of() : rows.stream().map(TaxonomyNodeDeleteCheckResponse::from).toList();
    }
}
