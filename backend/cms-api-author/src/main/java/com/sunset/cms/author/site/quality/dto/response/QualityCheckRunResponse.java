package com.sunset.cms.author.site.quality.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * QualityCheckRunResponse 레코드.
 *
 * 점검 실행 결과 전체(요약 수치 + 문제 목록). 아직 실행한 적이 없으면
 * 서비스가 null을 반환하고 화면은 빈 상태로 안내한다.
 */
public record QualityCheckRunResponse(
        Long id,
        String checkType,
        String status,
        int contentCount,
        int targetCount,
        int issueCount,
        int errorCount,
        int warningCount,
        int skippedCount,
        boolean includeExternal,
        OffsetDateTime startedAt,
        OffsetDateTime finishedAt,
        String createdBy,
        List<QualityCheckIssueResponse> issues) {

    public static QualityCheckRunResponse from(
            QualityCheckRunInternalResponse run, List<QualityCheckIssueInternalResponse> issues) {
        if (run == null) {
            return null;
        }
        return new QualityCheckRunResponse(
                run.id(),
                run.checkType(),
                run.status(),
                run.contentCount() == null ? 0 : run.contentCount(),
                run.targetCount() == null ? 0 : run.targetCount(),
                run.issueCount() == null ? 0 : run.issueCount(),
                run.errorCount() == null ? 0 : run.errorCount(),
                run.warningCount() == null ? 0 : run.warningCount(),
                run.skippedCount() == null ? 0 : run.skippedCount(),
                Boolean.TRUE.equals(run.includeExternal()),
                run.startedAt(),
                run.finishedAt(),
                run.createdBy(),
                QualityCheckIssueResponse.fromList(issues));
    }
}
