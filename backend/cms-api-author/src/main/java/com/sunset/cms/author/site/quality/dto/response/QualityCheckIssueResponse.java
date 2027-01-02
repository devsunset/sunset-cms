package com.sunset.cms.author.site.quality.dto.response;

import java.util.List;

/**
 * QualityCheckIssueResponse 레코드.
 *
 * 콘텐츠·블록 단위 문제 한 건. editPath는 수정 화면(스튜디오) 경로로,
 * 운영자가 문제 행에서 바로 해당 콘텐츠 편집으로 이동할 수 있게 한다.
 */
public record QualityCheckIssueResponse(
        Long id,
        Long contentId,
        String contentTitle,
        String publicPath,
        String editPath,
        String blockId,
        String blockType,
        String ruleCode,
        String severity,
        String target,
        String detail,
        String guidance,
        Integer httpStatus) {

    public static QualityCheckIssueResponse from(QualityCheckIssueInternalResponse row) {
        if (row == null) {
            return null;
        }
        return new QualityCheckIssueResponse(
                row.id(),
                row.contentId(),
                row.contentTitle(),
                row.publicPath(),
                "/admin/content/contents/studio/" + row.contentId(),
                row.blockId(),
                row.blockType(),
                row.ruleCode(),
                row.severity(),
                row.target(),
                row.detail(),
                row.guidance(),
                row.httpStatus());
    }

    public static List<QualityCheckIssueResponse> fromList(List<QualityCheckIssueInternalResponse> rows) {
        return rows == null ? List.of() : rows.stream().map(QualityCheckIssueResponse::from).toList();
    }
}
