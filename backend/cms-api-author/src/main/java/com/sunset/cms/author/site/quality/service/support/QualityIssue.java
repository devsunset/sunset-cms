package com.sunset.cms.author.site.quality.service.support;

/**
 * QualityIssue 레코드.
 *
 * 점검 규칙이 만들어 내는 문제 한 건(저장 전 내부 형태).
 * 콘텐츠 제목·공개 경로는 서비스가 저장 시점에 붙인다.
 */
public record QualityIssue(
        String blockId,
        String blockType,
        String ruleCode,
        String severity,
        String target,
        String detail,
        String guidance,
        Integer httpStatus) {

    public static final String ERROR = "ERROR";
    public static final String WARNING = "WARNING";

    public static QualityIssue error(
            String blockId, String blockType, String ruleCode, String target, String detail, String guidance) {
        return new QualityIssue(blockId, blockType, ruleCode, ERROR, target, detail, guidance, null);
    }

    public static QualityIssue warning(
            String blockId, String blockType, String ruleCode, String target, String detail, String guidance) {
        return new QualityIssue(blockId, blockType, ruleCode, WARNING, target, detail, guidance, null);
    }

    public QualityIssue withHttpStatus(Integer status) {
        return new QualityIssue(blockId, blockType, ruleCode, severity, target, detail, guidance, status);
    }
}
