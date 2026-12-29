package com.sunset.cms.author.asset.dto.response;

import com.sunset.cms.author.asset.dto.row.AssetFacetItemRow;

import java.util.List;

/**
 * AssetFacetItemResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetFacetItemResponse(
        String value,
        String label,
        Long count
) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AssetFacetItemResponse from(AssetFacetItemRow row) {
        return row == null ? null : new AssetFacetItemResponse(row.value(), row.label(), row.count());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AssetFacetItemResponse> fromList(List<AssetFacetItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AssetFacetItemResponse::from).toList();
    }
}
