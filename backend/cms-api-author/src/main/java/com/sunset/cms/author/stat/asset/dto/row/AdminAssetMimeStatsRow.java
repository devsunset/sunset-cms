package com.sunset.cms.author.stat.asset.dto.row;



/**
 * AdminAssetMimeStatsRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminAssetMimeStatsResponse로 변환해 내보낸다.
 */
public record AdminAssetMimeStatsRow(
        String mimeType,
        Long uploadCount,
        Long totalSizeBytes,
        Long trashCount) {}
