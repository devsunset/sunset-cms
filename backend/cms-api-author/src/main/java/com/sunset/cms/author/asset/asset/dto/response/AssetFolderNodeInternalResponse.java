package com.sunset.cms.author.asset.asset.dto.response;



/**
 * AssetFolderNodeInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AssetFolderNodeResponse로 변환해 내보낸다.
 */
public record AssetFolderNodeInternalResponse(
        String groupCode,
        String groupName,
        String deptCode,
        String year,
        String month,
        String day,
        Long count) {}
