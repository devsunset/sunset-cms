package com.sunset.cms.author.logs.export.service;

import com.sunset.cms.author.logs.export.config.CmsExportProperties;
import com.sunset.cms.author.logs.export.dto.request.NotificationTemplateExportRequest;
import com.sunset.cms.author.logs.export.model.ExportFileFormat;
import com.sunset.cms.author.logs.export.model.ExportType;
import com.sunset.cms.author.logs.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.logs.export.util.ExportResponseWriter;
import com.sunset.cms.author.logs.export.util.NotificationTemplateSheetWriter;
import com.sunset.cms.author.system.templates.dto.entity.NotificationTemplateEntity;
import com.sunset.cms.author.notification.mapper.NotificationMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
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
 * 알림 템플릿 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
/**
 * NotificationTemplateExportService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class NotificationTemplateExportService {

    private final NotificationMapper notificationMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            NotificationTemplateExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        UserPrincipal principal = requirePrincipal(authentication);

        List<NotificationTemplateEntity> rows = notificationMapper.selectTemplates();
        if (rows.size() > exportProperties.getMaxRows()) {
            throw new BusinessException(ErrorCode.EXPORT_ROW_LIMIT_EXCEEDED);
        }

        boolean useCsv = rows.size() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = useCsv ? "notification-templates-" + ts + ".csv" : "notification-templates-" + ts + ".xlsx";

        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> NotificationTemplateSheetWriter.writeCsv(rows, out),
                    out -> NotificationTemplateSheetWriter.writeXlsx(rows, out));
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
                    ExportType.NOTIFICATION_TEMPLATE,
                    body.getMode().name(),
                    body.getReason(),
                    fileFormat,
                    rows.size(),
                    exportProperties.getRowThreshold(),
                    body,
                    null,
                    null,
                    principal,
                    request,
                    durationMs,
                    errMsg == null,
                    errMsg);
        }
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }
}
