package com.sunset.cms.author.asset.dto.response;

import com.sunset.cms.author.asset.dto.row.AssetAccessibleGroupItemRow;

import java.util.List;

/**
 * AssetAccessibleGroupItemResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetAccessibleGroupItemResponse(String code, String name) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AssetAccessibleGroupItemResponse from(AssetAccessibleGroupItemRow row) {
        return row == null ? null : new AssetAccessibleGroupItemResponse(row.code(), row.name());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AssetAccessibleGroupItemResponse> fromList(List<AssetAccessibleGroupItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AssetAccessibleGroupItemResponse::from).toList();
    }
}
