package com.sunset.cms.author.logs.export.service;

import com.sunset.cms.author.logs.export.config.CmsExportProperties;
import com.sunset.cms.author.logs.export.dto.params.ExportDownloadLogParams;
import com.sunset.cms.author.logs.export.dto.request.ExportDownloadLogExportRequest;
import com.sunset.cms.author.logs.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.logs.export.mapper.ExportDownloadLogMapper;
import com.sunset.cms.author.logs.export.model.ExportDownloadMode;
import com.sunset.cms.author.logs.export.model.ExportFileFormat;
import com.sunset.cms.author.logs.export.model.ExportType;
import com.sunset.cms.author.logs.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.logs.export.support.ExportPageModeSupport;
import com.sunset.cms.author.logs.export.util.ExportDownloadLogSheetWriter;
import com.sunset.cms.author.logs.export.util.ExportResponseWriter;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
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
 * 다운로드 이력(사유) 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
/**
 * ExportDownloadLogExportService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ExportDownloadLogExportService {

    private final ExportDownloadLogMapper exportDownloadLogMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            ExportDownloadLogExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        validatePageMode(body);
        UserPrincipal principal = requirePrincipal(authentication);

        ExportDownloadLogParams query = buildQuery(body);
        long totalMatching = exportDownloadLogMapper.countByFilter(query);
        ExportLogRows bundle = loadRows(body, query, totalMatching);

        boolean useCsv = bundle.rowCount() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = useCsv ? "export-download-logs-" + ts + ".csv" : "export-download-logs-" + ts + ".xlsx";

        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> ExportDownloadLogSheetWriter.writeCsv(bundle.rows(), out),
                    out -> ExportDownloadLogSheetWriter.writeXlsx(bundle.rows(), out));
        } catch (IOException | RuntimeException e) {
            errMsg = CommonUtil.truncateOrDefault(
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
                    ExportType.DOWNLOAD_EXPORT_LOG,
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

    private record ExportLogRows(
            List<ExportDownloadLogItemResponse> rows, long rowCount, Integer pageIndex, Integer pageSize) {}

    private ExportLogRows loadRows(
            ExportDownloadLogExportRequest body, ExportDownloadLogParams query, long totalMatching) {
        if (body.getMode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            query.setOffset(0);
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);
            query.setLimit(limit);
            List<ExportDownloadLogItemResponse> rows = exportDownloadLogMapper.selectList(query);
            return new ExportLogRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.getPage(), body.getPageSize());
        query.setOffset(n.offset());
        query.setLimit(n.size());
        List<ExportDownloadLogItemResponse> rows = exportDownloadLogMapper.selectList(query);
        return new ExportLogRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(ExportDownloadLogExportRequest body) {
        CommonUtil.validatePageMode(
                body.getMode() == ExportDownloadMode.PAGE, body.getPage(), body.getPageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }

    private static ExportDownloadLogParams buildQuery(ExportDownloadLogExportRequest req) {
        ExportDownloadLogParams q = new ExportDownloadLogParams();
        q.setId(req.getId());
        q.setExportType(CommonUtil.blankToNull(req.getExportType()));
        q.setSuccess(req.getSuccess());
        q.setUserId(CommonUtil.blankToNull(req.getUserId()));
        q.setDownloadMode(CommonUtil.blankToNull(req.getDownloadMode()));
        q.setFileFormat(CommonUtil.blankToNull(req.getFileFormat()));
        q.setRowCountEq(req.getRowCountEq());
        q.setThresholdMin(req.getThresholdMin());
        q.setThresholdMax(req.getThresholdMax());
        q.setReasonContains(CommonUtil.blankToNull(req.getReasonContains()));
        q.setUsernameContains(CommonUtil.blankToNull(req.getUsernameContains()));
        q.setRoleNameContains(CommonUtil.blankToNull(req.getRoleNameContains()));
        q.setFilterSnapshotContains(CommonUtil.blankToNull(req.getFilterSnapshotContains()));
        q.setCreatedFrom(req.getFrom());
        q.setCreatedTo(req.getTo());
        return q;
    }
}
