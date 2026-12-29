package com.sunset.cms.author.asset.category.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.asset.category.dto.row.AssetCategoryRow;

/**
 * AssetCategoryResponse 레코드.
 *
 * 매퍼 조회 행(AssetCategoryRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record AssetCategoryResponse(
        Long id,
        String code,
        String name,
        String description,
        Integer sortOrder,
        Boolean active,
        Long assetCount,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AssetCategoryResponse from(AssetCategoryRow row) {
        return row == null ? null : new AssetCategoryResponse(row.id(), row.code(), row.name(), row.description(), row.sortOrder(), row.active(), row.assetCount(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AssetCategoryResponse> fromList(List<AssetCategoryRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AssetCategoryResponse::from).toList();
    }
}
