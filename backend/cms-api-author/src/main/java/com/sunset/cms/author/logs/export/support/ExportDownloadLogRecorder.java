package com.sunset.cms.author.logs.export.support;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.logs.export.dto.params.ExportDownloadLogInsertParams;
import com.sunset.cms.author.logs.export.mapper.ExportDownloadLogMapper;
import com.sunset.cms.author.logs.export.model.ExportFileFormat;
import com.sunset.cms.author.logs.export.model.ExportType;
import com.sunset.cms.author.logs.export.util.ExportHttpUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * ExportDownloadLogRecorder 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ExportDownloadLogRecorder {

    private final ExportDownloadLogMapper exportDownloadLogMapper;
    private final ObjectMapper objectMapper;

    /** 필터 DTO를 JSON으로 직렬화. 실패 시 {@code "{}"}. */
    public String filterSnapshotJson(Object filterBody) {
        if (filterBody == null) {
            return "{}";
        }
        try {
            return objectMapper.writeValueAsString(filterBody);
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    /**
     * 다운로드 이력 1건 기록. insert 실패 시 로그만 남기고 예외는 삼킨다(기존 서비스와 동일).
     */
    public void recordInsert(
            ExportType exportType,
            String downloadMode,
            String reason,
            ExportFileFormat fileFormat,
            long rowCount,
            int thresholdUsed,
            Object filterBody,
            Integer pageIndex,
            Integer pageSize,
            UserPrincipal principal,
            HttpServletRequest request,
            long durationMs,
            boolean success,
            String errorMessage) {
        try {
            exportDownloadLogMapper.insert(
                    new ExportDownloadLogInsertParams(
                            exportType.name(),
                            downloadMode,
                            reason,
                            fileFormat.name(),
                            rowCount,
                            thresholdUsed,
                            filterSnapshotJson(filterBody),
                            pageIndex,
                            pageSize,
                            principal.userId(),
                            principal.displayName(),
                            principal.role(),
                            ExportHttpUtil.resolveClientIp(request),
                            ExportHttpUtil.resolveUserAgent(request),
                            durationMs,
                            success,
                            errorMessage));
        } catch (RuntimeException logEx) {
            log.warn("export download log insert failed", logEx);
        }
    }
}
