package com.sunset.cms.author.logs.export.service;

import com.sunset.cms.author.logs.export.config.CmsExportProperties;
import com.sunset.cms.author.logs.export.dto.request.AuditExportRequest;
import com.sunset.cms.author.logs.export.model.ExportDownloadMode;
import com.sunset.cms.author.logs.export.model.ExportFileFormat;
import com.sunset.cms.author.logs.export.model.ExportType;
import com.sunset.cms.author.logs.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.logs.export.support.ExportPageModeSupport;
import com.sunset.cms.author.logs.export.util.AuditLogSheetWriter;
import com.sunset.cms.author.logs.export.util.ExportResponseWriter;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.audit.AuditLog;
import com.sunset.cms.infra.audit.AuditLogMapper;
import com.sunset.cms.infra.audit.AuditLogParams;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * 감사 로그 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
/**
 * AuditLogExportService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AuditLogExportService {

    private static final String WORK_LOGS_FILE_STEM = "work-logs";
    private static final java.util.Set<String> ALLOWED_ACCESS_TYPES =
            java.util.Set.of("LOGIN", "LOGOUT", "FORCED_LOGIN");
    private static final java.util.Set<String> ALLOWED_SCOPES =
            java.util.Set.of("WORK", "ACCESS");

    private final AuditLogMapper auditLogMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            AuditExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        validatePageMode(body);
        UserPrincipal principal = requirePrincipal(authentication);

        AuditLogParams query = buildQuery(body);
        long totalMatching = auditLogMapper.countByFilter(query);
        AuditExportRows bundle = loadAuditRows(body, query, totalMatching);

        boolean useCsv = bundle.rowCount() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String stem = resolveAuditExportFileStem(body.getScope());
        String filename = useCsv ? stem + "-" + ts + ".csv" : stem + "-" + ts + ".xlsx";

        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> AuditLogSheetWriter.writeCsv(bundle.rows(), out),
                    out -> AuditLogSheetWriter.writeXlsx(bundle.rows(), out));
        } catch (IOException | RuntimeException e) {
            errMsg =
                    CommonUtil.truncateOrDefault(
                            e.getMessage(),
                            CommonUtil.DEFAULT_MAX_MESSAGE_LEN,
                            CommonUtil.DEFAULT_EMPTY_MESSAGE);
            if (e instanceof IOException io) {
                throw io;
            }
            throw (RuntimeException) e;
        } finally {
            long durationMs = System.currentTimeMillis() - startMs;
            exportDownloadLogRecorder.recordInsert(
                    ExportType.AUDIT_LOG,
                    body.getMode().name(),
                    body.getReason(),
                    fileFormat,
                    bundle.rowCount(),
                    exportProperties.getRowThreshold(),
                    body,
                    bundle.pageIndex(),
                    bundle.pageSize(),
                    principal,
                    request,
                    durationMs,
                    errMsg == null,
                    errMsg);
        }
    }

    private record AuditExportRows(
            List<AuditLog> rows, long rowCount, Integer pageIndex, Integer pageSize) {}

    private AuditExportRows loadAuditRows(
            AuditExportRequest body, AuditLogParams query, long totalMatching) {
        if (body.getMode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            query.setOffset(0);
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);
            query.setLimit(limit);
            List<AuditLog> rows = auditLogMapper.selectList(query);
            CommonUtil.applyDescendingListNoBoxed(rows, totalMatching, 0, AuditLog::setListNo);
            return new AuditExportRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.getPage(), body.getPageSize());
        query.setOffset(n.offset());
        query.setLimit(n.size());
        List<AuditLog> rows = auditLogMapper.selectList(query);
        CommonUtil.applyDescendingListNoBoxed(rows, totalMatching, n.offset(), AuditLog::setListNo);
        return new AuditExportRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(AuditExportRequest body) {
        CommonUtil.validatePageMode(
                body.getMode() == ExportDownloadMode.PAGE, body.getPage(), body.getPageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }

    private static AuditLogParams buildQuery(AuditExportRequest req) {
        AuditLogParams q = new AuditLogParams();
        q.setId(req.getId());
        q.setUserId(CommonUtil.blankToNull(req.getUserId()));
        q.setAccessType(CommonUtil.parseAllowedUpperOrNull(req.getAccessType(), ALLOWED_ACCESS_TYPES));
        q.setUsernameContains(CommonUtil.blankToNull(req.getUsername()));
        q.setCmsUsernameContains(CommonUtil.blankToNull(req.getCmsUsername()));
        q.setRole(CommonUtil.blankToNull(req.getRole()));
        q.setActionType(CommonUtil.blankToNull(req.getActionType()));
        q.setResourceType(CommonUtil.blankToNull(req.getResourceType()));
        q.setResourceId(req.getResourceId());
        q.setResourceSlugContains(CommonUtil.blankToNull(req.getResourceSlug()));
        q.setRequestUriContains(CommonUtil.blankToNull(req.getRequestUri()));
        q.setHttpMethod(CommonUtil.blankToNull(req.getHttpMethod()));
        q.setClientIpContains(CommonUtil.blankToNull(req.getClientIp()));
        q.setUserAgentContains(CommonUtil.blankToNull(req.getUserAgent()));
        q.setSuccess(req.getSuccess());
        q.setResponseStatus(req.getResponseStatus());
        q.setTraceIdContains(CommonUtil.blankToNull(req.getTraceId()));
        q.setErrorCodeContains(CommonUtil.blankToNull(req.getErrorCode()));
        q.setErrorMessageContains(CommonUtil.blankToNull(req.getErrorMessage()));
        q.setCreatedFrom(req.getFrom());
        q.setCreatedTo(req.getTo());
        q.setSortBy(CommonUtil.blankToNull(req.getSortBy()));
        q.setSortDir(CommonUtil.blankToNull(req.getSortDir()));
        q.setAuditScope(CommonUtil.parseAllowedUpperOrNull(req.getScope(), ALLOWED_SCOPES));
        return q;
    }

    /**
     * 접근 로그(ACCESS)와 작업 로그(ALL/WORK/미지정) 다운로드 파일명을 구분한다.
     */
    private static String resolveAuditExportFileStem(String scope) {
        if (scope == null) {
            return WORK_LOGS_FILE_STEM;
        }
        String t = scope.trim();
        if (t.isEmpty() || "ALL".equalsIgnoreCase(t)) {
            return WORK_LOGS_FILE_STEM;
        }
        if ("ACCESS".equalsIgnoreCase(t)) {
            return "access-logs";
        }
        if ("WORK".equalsIgnoreCase(t)) {
            return WORK_LOGS_FILE_STEM;
        }
        return "audit-logs";
    }
}
