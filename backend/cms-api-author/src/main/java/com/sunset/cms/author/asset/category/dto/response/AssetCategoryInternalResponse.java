package com.sunset.cms.author.asset.category.dto.response;

import java.time.OffsetDateTime;

/**
 * AssetCategoryInternalResponse 레코드.
 *
 * 자산 분류 한 건과 연결된 자산 수(assetCount, 휴지통 포함)를 함께 전달한다.
 * 연결 자산이 있으면 분류 삭제를 거부하므로 화면에서 그 수를 그대로 보여준다.
 */
public record AssetCategoryInternalResponse(
        Long id,
        String code,
        String name,
        String description,
        Integer sortOrder,
        Boolean active,
        Long assetCount,
        OffsetDateTime updatedAt) {}
