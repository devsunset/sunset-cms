package com.sunset.cms.author.site.quality.dto.response;

/**
 * QualityCheckIssueInternalResponse 레코드.
 *
 * 점검 문제 한 행(cms_quality_check_issue). API 응답과 같은 필드를 쓴다.
 */
public record QualityCheckIssueInternalResponse(
        Long id,
        Long contentId,
        String contentTitle,
        String publicPath,
        String blockId,
        String blockType,
        String ruleCode,
        String severity,
        String target,
        String detail,
        String guidance,
        Integer httpStatus) {}
