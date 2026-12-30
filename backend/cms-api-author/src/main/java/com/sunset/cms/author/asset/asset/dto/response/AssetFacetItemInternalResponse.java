package com.sunset.cms.author.asset.asset.dto.response;



/**
 * AssetFacetItemInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AssetFacetItemResponse로 변환해 내보낸다.
 */
public record AssetFacetItemInternalResponse(
        String value,
        String label,
        Long count) {}
