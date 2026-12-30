package com.sunset.cms.author.asset.asset.dto.response;



/**
 * AssetAccessibleGroupItemInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AssetAccessibleGroupItemResponse로 변환해 내보낸다.
 */
public record AssetAccessibleGroupItemInternalResponse(
        String code,
        String name) {}
