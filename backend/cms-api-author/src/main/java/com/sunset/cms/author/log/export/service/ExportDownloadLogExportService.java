package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.log.export.config.CmsExportProperties;
import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogInternalRequest;
import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogExportRequest;
import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.log.export.mapper.ExportDownloadLogMapper;
import com.sunset.cms.author.log.export.type.ExportDownloadMode;
import com.sunset.cms.author.log.export.type.ExportFileFormat;
import com.sunset.cms.author.log.export.type.ExportType;
import com.sunset.cms.author.log.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.log.export.support.ExportPageModeSupport;
import com.sunset.cms.author.log.export.util.ExportDownloadLogSheetWriter;
import com.sunset.cms.author.log.export.util.ExportResponseWriter;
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

        ExportDownloadLogInternalRequest query = buildQuery(body);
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
                    body.mode().name(),
                    body.reason(),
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
            ExportDownloadLogExportRequest body, ExportDownloadLogInternalRequest query, long totalMatching) {
        if (body.mode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);

            query = query.withPaging(0, limit);
            List<ExportDownloadLogItemResponse> rows = ExportDownloadLogItemResponse.fromList(exportDownloadLogMapper.selectList(query));
            return new ExportLogRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.page(), body.pageSize());
        query = query.withPaging(n.offset(), n.size());
        List<ExportDownloadLogItemResponse> rows = ExportDownloadLogItemResponse.fromList(exportDownloadLogMapper.selectList(query));
        return new ExportLogRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(ExportDownloadLogExportRequest body) {
        CommonUtil.validatePageMode(
                body.mode() == ExportDownloadMode.PAGE, body.page(), body.pageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }

    private static ExportDownloadLogInternalRequest buildQuery(ExportDownloadLogExportRequest req) {
        ExportDownloadLogInternalRequest q = new ExportDownloadLogInternalRequest(
                req.id(),
                CommonUtil.blankToNull(req.exportType()),
                req.success(),
                CommonUtil.blankToNull(req.userId()),
                CommonUtil.blankToNull(req.downloadMode()),
                CommonUtil.blankToNull(req.fileFormat()),
                req.rowCountEq(),
                req.thresholdMin(),
                req.thresholdMax(),
                CommonUtil.blankToNull(req.reasonContains()),
                CommonUtil.blankToNull(req.usernameContains()),
                CommonUtil.blankToNull(req.roleNameContains()),
                CommonUtil.blankToNull(req.filterSnapshotContains()),
                req.from(),
                req.to(),
                null,
                null,
                0,
                0);
        return q;
    }
}
