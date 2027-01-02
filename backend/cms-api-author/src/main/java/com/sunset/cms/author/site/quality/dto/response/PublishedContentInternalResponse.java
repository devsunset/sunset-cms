package com.sunset.cms.author.site.quality.dto.response;

/**
 * PublishedContentInternalResponse 레코드.
 *
 * 점검 대상 발행 콘텐츠 한 행. metadataJson은 본문 블록(metadata.blocks) 원문 JSON이다.
 */
public record PublishedContentInternalResponse(
        Long id,
        String title,
        String slug,
        String siteNodePath,
        String metadataJson) {}
