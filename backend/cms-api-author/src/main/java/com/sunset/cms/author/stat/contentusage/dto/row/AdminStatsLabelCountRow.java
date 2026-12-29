package com.sunset.cms.author.stat.contentusage.dto.row;



/**
 * AdminStatsLabelCountRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminStatsLabelCountResponse로 변환해 내보낸다.
 */
public record AdminStatsLabelCountRow(
        String key,
        String label,
        Long value) {}
