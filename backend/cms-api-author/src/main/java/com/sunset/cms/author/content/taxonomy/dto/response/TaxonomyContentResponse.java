package com.sunset.cms.author.content.taxonomy.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * TaxonomyContentResponse 레코드.
 *
 * 매퍼 조회 행(TaxonomyContentInternalResponse)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record TaxonomyContentResponse(
        Long id,
        String title,
        String siteNodeNamePath,
        String serviceStatus,
        String workflowStatus,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static TaxonomyContentResponse from(TaxonomyContentInternalResponse row) {
        return row == null ? null : new TaxonomyContentResponse(row.id(), row.title(), row.siteNodeNamePath(), row.serviceStatus(), row.workflowStatus(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<TaxonomyContentResponse> fromList(List<TaxonomyContentInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(TaxonomyContentResponse::from).toList();
    }
}
