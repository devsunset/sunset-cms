package com.sunset.cms.author.stat.content.dto.response;

import com.sunset.cms.author.stat.content.dto.row.AdminContentTaxonomyHierarchyRow;

import java.util.List;
/**
 * AdminContentTaxonomyHierarchyResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record AdminContentTaxonomyHierarchyResponse(
        String groupName,
        String taxonomyPath,
        Long createdCount,
        Long publishedCount,
        Long pendingCount,
        Double publishRate,
        Double pendingRate) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AdminContentTaxonomyHierarchyResponse from(AdminContentTaxonomyHierarchyRow row) {
        return row == null ? null : new AdminContentTaxonomyHierarchyResponse(row.groupName(), row.taxonomyPath(), row.createdCount(), row.publishedCount(), row.pendingCount(), row.publishRate(), row.pendingRate());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AdminContentTaxonomyHierarchyResponse> fromList(List<AdminContentTaxonomyHierarchyRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AdminContentTaxonomyHierarchyResponse::from).toList();
    }
}
