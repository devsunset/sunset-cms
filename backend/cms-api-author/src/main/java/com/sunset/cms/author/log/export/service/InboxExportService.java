package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxResponse;

import com.sunset.cms.author.log.export.config.CmsExportProperties;
import com.sunset.cms.author.log.export.dto.request.InboxExportRequest;
import com.sunset.cms.author.log.export.type.ExportDownloadMode;
import com.sunset.cms.author.log.export.type.ExportFileFormat;
import com.sunset.cms.author.log.export.type.ExportType;
import com.sunset.cms.author.log.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.log.export.support.ExportPageModeSupport;
import com.sunset.cms.author.log.export.util.ExportResponseWriter;
import com.sunset.cms.author.log.export.util.InboxListSheetWriter;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationInternalRequest;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxInternalResponse;
import com.sunset.cms.author.inbox.notification.mapper.NotificationMapper;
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
 * 인박스 알림 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
public class InboxExportService {

    private final NotificationMapper notificationMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            InboxExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        validatePageMode(body);
        UserPrincipal principal = requirePrincipal(authentication);

        NotificationInternalRequest query = buildQuery(body, principal.userId());
        final long totalMatching;
        if (isSentBox(body)) {
            totalMatching = notificationMapper.countSentBox(query);
        } else {
            totalMatching = notificationMapper.countInbox(query);
        }

        InboxExportRows bundle = loadRows(body, query, totalMatching);

        boolean useCsv = bundle.rowCount() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = useCsv ? "inbox-" + ts + ".csv" : "inbox-" + ts + ".xlsx";

        boolean sentBox = isSentBox(body);
        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> InboxListSheetWriter.writeCsv(bundle.rows(), out, sentBox),
                    out -> InboxListSheetWriter.writeXlsx(bundle.rows(), out, sentBox));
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
                    ExportType.INBOX,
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

    private record InboxExportRows(
            List<NotificationInboxInternalResponse> rows, long rowCount, Integer pageIndex, Integer pageSize) {}

    private InboxExportRows loadRows(InboxExportRequest body, NotificationInternalRequest query, long totalMatching) {
        if (body.mode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);

            query = query.withPaging(0, limit);
            List<NotificationInboxInternalResponse> rows = fetchList(query, body);
            return new InboxExportRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.page(), body.pageSize());
        query = query.withPaging(n.offset(), n.size());
        List<NotificationInboxInternalResponse> rows = fetchList(query, body);
        return new InboxExportRows(rows, rows.size(), n.page(), n.size());
    }

    private List<NotificationInboxInternalResponse> fetchList(NotificationInternalRequest query, InboxExportRequest body) {
        if (isSentBox(body)) {
            return notificationMapper.selectSentBoxList(query);
        }
        return notificationMapper.selectInboxList(query);
    }

    private static boolean isSentBox(InboxExportRequest body) {
        String b = body.box();
        return b != null && "SENT".equalsIgnoreCase(b.trim());
    }

    private static NotificationInternalRequest buildQuery(InboxExportRequest req, String userId) {
        boolean sentBox = isSentBox(req);
        return new NotificationInternalRequest(
                sentBox ? null : userId,
                sentBox ? userId : null,
                null,
                null,
                CommonUtil.blankToNull(req.templateCode()),
                CommonUtil.blankToNull(req.counterpartyName()),
                sentBox ? null : normalizeReadStatus(req.readStatus()),
                req.from(),
                req.to(),
                null,
                null);
    }

    private static String normalizeReadStatus(String raw) {
        String u = CommonUtil.parseAllowedUpperOrNull(raw, java.util.Set.of("UNREAD", "READ", "ALL"));
        if (u == null) {
            return null;
        }
        return "ALL".equals(u) ? null : u;
    }

    private static void validatePageMode(InboxExportRequest body) {
        CommonUtil.validatePageMode(
                body.mode() == ExportDownloadMode.PAGE, body.page(), body.pageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }
}
