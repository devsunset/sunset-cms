package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.system.request.dto.params.AccountRequestListFilterParams;
import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemResponse;
import com.sunset.cms.author.system.request.mapper.AccountRequestMapper;
import com.sunset.cms.author.log.export.config.CmsExportProperties;
import com.sunset.cms.author.log.export.dto.request.AccountRequestListExportRequest;
import com.sunset.cms.author.log.export.model.ExportDownloadMode;
import com.sunset.cms.author.log.export.model.ExportFileFormat;
import com.sunset.cms.author.log.export.model.ExportType;
import com.sunset.cms.author.log.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.log.export.support.ExportPageModeSupport;
import com.sunset.cms.author.log.export.util.AccountRequestListSheetWriter;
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
 * 계정 신청 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
/**
 * AccountRequestListExportService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AccountRequestListExportService {

    private final AccountRequestMapper accountRequestMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            AccountRequestListExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        validatePageMode(body);
        UserPrincipal principal = requirePrincipal(authentication);

        AccountRequestExportRows bundle = loadRows(body);
        boolean useCsv = bundle.rowCount() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename =
                useCsv ? "account-requests-" + ts + ".csv" : "account-requests-" + ts + ".xlsx";

        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            long startNo =
                    bundle.pageIndex() != null && bundle.pageSize() != null
                            ? (long) bundle.pageIndex() * (long) bundle.pageSize() + 1L
                            : 1L;

            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> AccountRequestListSheetWriter.writeCsv(bundle.rows(), out, startNo),
                    out -> AccountRequestListSheetWriter.writeXlsx(bundle.rows(), out, startNo));
        } catch (IOException | RuntimeException e) {
            errMsg =
                    CommonUtil.truncateOrDefault(
                            e.getMessage(),
                            CommonUtil.DEFAULT_MAX_MESSAGE_LEN,
                            CommonUtil.DEFAULT_EMPTY_MESSAGE);
            if (e instanceof IOException io) {
                throw io;
            }
            throw e;
        } finally {
            long durationMs = System.currentTimeMillis() - startMs;
            exportDownloadLogRecorder.recordInsert(
                    ExportType.ACCOUNT_REQUEST,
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

    private record AccountRequestExportRows(
            List<AccountRequestListItemResponse> rows, long rowCount, Integer pageIndex, Integer pageSize) {}

    private AccountRequestExportRows loadRows(AccountRequestListExportRequest body) {
        AccountRequestListFilterParams f = new AccountRequestListFilterParams(
                CommonUtil.blankToNull(body.status()),
                CommonUtil.blankToNull(body.requestedUserid()),
                CommonUtil.blankToNull(body.username()),
                CommonUtil.blankToNull(body.email()),
                null,
                body.createdFrom(),
                body.createdTo());
        // phone 필터는 프론트에서 제외(조건 미포함 시 쿼리 `<if phoneContains>`가 스킵되도록 null 유지).
        long totalMatching = accountRequestMapper.countList(f);

        if (body.mode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);
            List<AccountRequestListItemResponse> rows = AccountRequestListItemResponse.fromList(accountRequestMapper.selectList(f, 0, limit));
            return new AccountRequestExportRows(rows, rows.size(), null, null);
        }

        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.page(), body.pageSize());
        int offset = n.offset();
        List<AccountRequestListItemResponse> rows = AccountRequestListItemResponse.fromList(accountRequestMapper.selectList(f, offset, n.size()));
        return new AccountRequestExportRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(AccountRequestListExportRequest body) {
        CommonUtil.validatePageMode(
                body.mode() == ExportDownloadMode.PAGE, body.page(), body.pageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }
}
