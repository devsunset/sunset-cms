package com.sunset.cms.author.stat.content.dto.row;



/**
 * AdminContentTaxonomyHierarchyRow 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminContentTaxonomyHierarchyResponse로 변환해 내보낸다.
 */
public record AdminContentTaxonomyHierarchyRow(
        String groupName,
        String taxonomyPath,
        Long createdCount,
        Long publishedCount,
        Long pendingCount,
        Double publishRate,
        Double pendingRate) {}
